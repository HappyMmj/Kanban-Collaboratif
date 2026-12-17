import { createHash, randomBytes } from 'node:crypto';
import { initDB } from '../config/db.js';
import { getClientOrigin } from '../config/security.js';

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const inviteDetails = `SELECT i.id, i.project_id, i.invited_by, i.status, i.expires_at, i.max_uses, i.use_count,
                             p.name AS project_name, inviter.username AS inviter_name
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
       VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+7 days'), 1)`,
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
    await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE project_id = ? AND status = 'PENDING' AND julianday(expires_at) <= julianday('now')", [req.params.projectId]);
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
        "INSERT OR IGNORE INTO invitation_responses (invitation_id, user_id, status) VALUES (?, ?, 'PENDING')",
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
    await db.exec('BEGIN IMMEDIATE');
    try {
      const invitation = req.params.invitationId
        ? await db.get(`${inviteDetails} WHERE i.id = ?`, [req.params.invitationId])
        : await db.get(`${inviteDetails} WHERE i.token_hash = ?`, [hashToken(req.params.token)]);
      if (!invitation) {
        await db.exec('ROLLBACK');
        return res.status(404).json({ message: 'Lien d’invitation introuvable.' });
      }
      if (invitation.status !== 'PENDING' || new Date(invitation.expires_at) <= new Date() || invitation.use_count >= invitation.max_uses) {
        if (invitation.status === 'PENDING' && new Date(invitation.expires_at) <= new Date()) {
          await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE id = ?", [invitation.id]);
        }
        await db.exec('COMMIT');
        return res.status(410).json({ message: 'Ce lien est expiré, révoqué ou déjà utilisé.' });
      }
      if (invitation.invited_by === req.user.id) {
        await db.exec('ROLLBACK');
        return res.status(400).json({ message: 'Vous ne pouvez pas répondre à votre propre invitation.' });
      }
      const existingResponse = await db.get('SELECT status FROM invitation_responses WHERE invitation_id = ? AND user_id = ?', [invitation.id, req.user.id]);
      if (req.params.invitationId && (!existingResponse || existingResponse.status !== 'PENDING')) {
        await db.exec('ROLLBACK');
        return res.status(404).json({ message: 'Invitation en attente introuvable.' });
      }
      if (existingResponse && existingResponse.status !== 'PENDING') {
        await db.exec('ROLLBACK');
        return res.status(409).json({ message: 'Vous avez déjà répondu à cette invitation.' });
      }

      if (responseStatus === 'ACCEPTED') {
        await db.run(
          "INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?, ?, 'MEMBER')",
          [invitation.project_id, req.user.id]
        );
        await db.run('UPDATE project_invitations SET use_count = use_count + 1, status = CASE WHEN use_count + 1 >= max_uses THEN \'ACCEPTED\' ELSE status END WHERE id = ?', [invitation.id]);
      } else {
        await db.run("UPDATE project_invitations SET status = 'DECLINED' WHERE id = ?", [invitation.id]);
      }
      if (existingResponse) {
        await db.run('UPDATE invitation_responses SET status = ?, responded_at = CURRENT_TIMESTAMP WHERE invitation_id = ? AND user_id = ?', [responseStatus, invitation.id, req.user.id]);
      } else {
        await db.run('INSERT INTO invitation_responses (invitation_id, user_id, status) VALUES (?, ?, ?)', [invitation.id, req.user.id, responseStatus]);
      }
      await db.exec('COMMIT');
      res.json({ status: responseStatus, project_id: invitation.project_id });
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Réponse à l’invitation impossible.', error);
    res.status(500).json({ message: 'Impossible de traiter cette invitation.' });
  }
};

export const getPendingInvitations = async (req, res) => {
  try {
    const db = await initDB();
    await db.run("UPDATE project_invitations SET status = 'EXPIRED' WHERE status = 'PENDING' AND julianday(expires_at) <= julianday('now')");
    const invitations = await db.all(
      `SELECT i.id, i.project_id, i.expires_at, i.created_at,
              p.name AS project_name, u.username AS inviter_name
       FROM invitation_responses r
       JOIN project_invitations i ON i.id = r.invitation_id
       JOIN projects p ON p.id = i.project_id
       JOIN users u ON u.id = i.invited_by
       WHERE r.user_id = ? AND r.status = 'PENDING' AND i.status = 'PENDING'
         AND i.use_count < i.max_uses AND julianday(i.expires_at) > julianday('now')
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
