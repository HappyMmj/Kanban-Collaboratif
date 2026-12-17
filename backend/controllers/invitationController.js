import { createHash, randomBytes } from 'node:crypto';
import { initDB } from '../config/db.js';
import { getClientOrigin } from '../config/security.js';

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const inviteDetails = `SELECT i.id, i.project_id, i.invited_by, i.status, i.expires_at, i.max_uses, i.use_count,
                             p.name AS project_name, p.owner_id, inviter.username AS inviter_name
                      FROM project_invitations i
                      JOIN projects p ON p.id = i.project_id
                      JOIN users inviter ON inviter.id = i.invited_by`;

export const createProjectInvitation = async (req, res) => {
  try {
    const db = await initDB();
    const membership = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!membership) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    if (membership.role !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut créer un lien d’invitation.' });
    const project = await db.get('SELECT id FROM projects WHERE id = ?', [req.params.projectId]);
    if (!project) return res.status(404).json({ message: 'Projet introuvable.' });

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    const result = await db.run(
      `INSERT INTO project_invitations (project_id, invited_by, token_hash, expires_at, max_uses)
       VALUES (?, ?, ?, NOW() + INTERVAL '7 days', 10)`,   // le lien peut accepter 10 personne au max
      [project.id, req.user.id, tokenHash]
    );
    const invitation = await db.get(`${inviteDetails} WHERE i.id = ?`, [result.lastID]);
    res.status(201).json({ ...invitation, url: `${getClientOrigin()}/invitations/${token}` });
  } catch (error) {
    console.error('Création du lien d’invitation impossible.', error);
    res.status(500).json({ message: 'Impossible de créer le lien d’invitation.' });
  }
};

export const listProjectInvitations = async (req, res) => {
  try {
    const db = await initDB();
    const membership = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!membership) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    if (membership.role !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut gérer les invitations.' });
    await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE project_id = ? AND status = 'PENDING' AND expires_at <= NOW()", [req.params.projectId]);
    const invitations = await db.all(
      `SELECT i.id, i.status, i.expires_at, i.max_uses, i.use_count, i.created_at,
              u.username AS invited_by_name
       FROM project_invitations i JOIN users u ON u.id = i.invited_by
       WHERE i.project_id = ? ORDER BY i.created_at DESC`,
      [req.params.projectId]
    );
    res.json(invitations);
  } catch (error) {
    console.error('Chargement des invitations impossible.', error);
    res.status(500).json({ message: 'Impossible de charger les invitations.' });
  }
};

export const revokeProjectInvitation = async (req, res) => {
  try {
    const db = await initDB();
    const membership = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!membership) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    if (membership.role !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut révoquer un lien.' });
    const result = await db.run(
      `UPDATE project_invitations SET status = 'REVOKED'
       WHERE id = ? AND project_id = ? AND status = 'PENDING'`,
      [req.params.invitationId, req.params.projectId]
    );
    if (!result.changes) return res.status(404).json({ message: 'Invitation active introuvable.' });
    res.json({ message: 'Lien révoqué.' });
  } catch (error) {
    console.error('Révocation du lien impossible.', error);
    res.status(500).json({ message: 'Impossible de révoquer le lien.' });
  }
};

export const getInvitationByToken = async (req, res) => {
  try {
    const db = await initDB();
    let invitation = await db.get(`${inviteDetails} WHERE i.token_hash = ?`, [hashToken(req.params.token)]);
    if (!invitation) return res.status(404).json({ message: 'Lien d’invitation introuvable.' });
    if (invitation.status === 'PENDING' && new Date(invitation.expires_at) <= new Date()) {
      await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE id = ? AND status = 'PENDING'", [invitation.id]);
      invitation.status = 'EXPIRED';
    }
    const isMember = req.user && await db.get('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [invitation.project_id, req.user.id]);
    if (req.user && invitation.status === 'PENDING' && invitation.use_count < invitation.max_uses &&
        new Date(invitation.expires_at) > new Date() && invitation.invited_by !== req.user.id && !isMember) {
      await db.run(
        "INSERT INTO invitation_responses (invitation_id, user_id, status) VALUES (?, ?, 'PENDING') ON CONFLICT (invitation_id, user_id) DO NOTHING",
        [invitation.id, req.user.id]
      );
    }
    const myResponse = req.user
      ? await db.get('SELECT status FROM invitation_responses WHERE invitation_id = ? AND user_id = ?', [invitation.id, req.user.id])
      : null;
    res.json({
      id: invitation.id,
      project_id: invitation.project_id,
      project_name: invitation.project_name,
      inviter_name: invitation.inviter_name,
      expires_at: invitation.expires_at,
      status: invitation.status,
      available: invitation.status === 'PENDING' && invitation.use_count < invitation.max_uses && !isMember,
      is_member: Boolean(isMember),
      response: myResponse?.status || null,
    });
  } catch (error) {
    console.error('Vérification du lien impossible.', error);
    res.status(500).json({ message: 'Impossible de vérifier le lien d’invitation.' });
  }
};

export const respondToInvitation = async (req, res) => {
  const response = req.body?.response;
  const responseStatus = response === 'accept' ? 'ACCEPTED' : response === 'decline' ? 'DECLINED' : null;
  if (!responseStatus) return res.status(400).json({ message: 'La réponse doit être accept ou decline.' });
  try {
    const db = await initDB();
    const result = await db.transaction(async (tx) => {
      const invitation = req.params.invitationId
        ? await tx.get(`${inviteDetails} WHERE i.id = ? FOR UPDATE OF i`, [req.params.invitationId])
        : await tx.get(`${inviteDetails} WHERE i.token_hash = ? FOR UPDATE OF i`, [hashToken(req.params.token)]);
      if (!invitation) {
        const error = new Error('INVITATION_NOT_FOUND');
        error.status = 404;
        throw error;
      }
      if (invitation.status !== 'PENDING' || new Date(invitation.expires_at) <= new Date() || invitation.use_count >= invitation.max_uses) {
        if (invitation.status === 'PENDING' && new Date(invitation.expires_at) <= new Date()) {
          await tx.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE id = ?", [invitation.id]);
        }
        return { httpStatus: 410, message: 'Ce lien est expiré, révoqué ou déjà utilisé.' };
      }
      if (invitation.invited_by === req.user.id) {
        const error = new Error('OWN_INVITATION');
        error.status = 400;
        throw error;
      }
      const existingResponse = await tx.get('SELECT status FROM invitation_responses WHERE invitation_id = ? AND user_id = ?', [invitation.id, req.user.id]);
      if (req.params.invitationId && (!existingResponse || existingResponse.status !== 'PENDING')) {
        const error = new Error('PENDING_INVITATION_NOT_FOUND');
        error.status = 404;
        throw error;
      }
      if (existingResponse && existingResponse.status !== 'PENDING') {
        const error = new Error('INVITATION_ALREADY_ANSWERED');
        error.status = 409;
        throw error;
      }

      if (responseStatus === 'ACCEPTED') {
        await tx.run(
          "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'MEMBER') ON CONFLICT (project_id, user_id) DO NOTHING",
          [invitation.project_id, req.user.id]
        );
        await tx.run('UPDATE project_invitations SET use_count = use_count + 1, status = CASE WHEN use_count + 1 >= max_uses THEN \'ACCEPTED\' ELSE status END WHERE id = ?', [invitation.id]);
      } else {
        await tx.run("UPDATE project_invitations SET status = 'DECLINED' WHERE id = ?", [invitation.id]);
      }
      if (existingResponse) {
        await tx.run('UPDATE invitation_responses SET status = ?, responded_at = CURRENT_TIMESTAMP WHERE invitation_id = ? AND user_id = ?', [responseStatus, invitation.id, req.user.id]);
      } else {
        await tx.run('INSERT INTO invitation_responses (invitation_id, user_id, status) VALUES (?, ?, ?)', [invitation.id, req.user.id, responseStatus]);
      }
      return { status: responseStatus, project_id: invitation.project_id, owner_id: invitation.owner_id };
    });
    if (result.httpStatus) return res.status(result.httpStatus).json({ message: result.message });
    if (result.status === 'ACCEPTED') {
      req.app.get('io')?.to(`user:${result.owner_id}`).emit('project_members_updated', {
        projectId: result.project_id,
      });
    }
    res.json(result);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: ({
      INVITATION_NOT_FOUND: 'Lien d’invitation introuvable.',
      INVITATION_UNAVAILABLE: 'Ce lien est expiré, révoqué ou déjà utilisé.',
      OWN_INVITATION: 'Vous ne pouvez pas répondre à votre propre invitation.',
      PENDING_INVITATION_NOT_FOUND: 'Invitation en attente introuvable.',
      INVITATION_ALREADY_ANSWERED: 'Vous avez déjà répondu à cette invitation.',
    })[error.message] });
    console.error('Réponse à l’invitation impossible.', error);
    res.status(500).json({ message: 'Impossible de traiter cette invitation.' });
  }
};

export const getPendingInvitations = async (req, res) => {
  try {
    const db = await initDB();
    await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE status = 'PENDING' AND expires_at <= NOW()");
    const invitations = await db.all(
      `SELECT i.id, i.project_id, i.expires_at, i.created_at,
              p.name AS project_name, u.username AS inviter_name
       FROM invitation_responses r
       JOIN project_invitations i ON i.id = r.invitation_id
       JOIN projects p ON p.id = i.project_id
       JOIN users u ON u.id = i.invited_by
       WHERE r.user_id = ? AND r.status = 'PENDING' AND i.status = 'PENDING'
         AND i.use_count < i.max_uses AND i.expires_at > NOW()
         AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = i.project_id AND pm.user_id = r.user_id)
       ORDER BY i.created_at DESC`,
      [req.user.id]
    );
    res.json(invitations);
  } catch (error) {
    console.error('Chargement des invitations en attente impossible.', error);
    res.status(500).json({ message: 'Impossible de charger les invitations.' });
  }
};
