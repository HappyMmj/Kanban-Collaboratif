import { initDB } from '../config/db.js';
import { removeMemberFromProjectSockets } from '../services/projectSockets.js';

export const removeProjectMember = async (req, res) => {
  const { projectId, memberId } = req.params;
  const targetUserId = Number(memberId);
  if (!Number.isSafeInteger(targetUserId) || targetUserId < 1) {
    return res.status(400).json({ message: 'Identifiant de membre invalide.' });
  }
  try {
    const db = await initDB();
    const actor = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, req.user.id]);
    if (!actor) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    if (actor.role !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut retirer un membre.' });
    const target = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, targetUserId]);
    if (!target || target.role === 'OWNER') return res.status(404).json({ message: 'Membre introuvable.' });

    await db.run('UPDATE tasks SET assignee_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE project_id = ? AND assignee_id = ?', [projectId, targetUserId]);
    await db.run('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, targetUserId]);
    const io = req.app.get('io');
    if (io) {
      await removeMemberFromProjectSockets(io, projectId, targetUserId);
      io.to(`project:${projectId}`).emit('board_updated', { projectId: Number(projectId) });
    }
    res.json({ message: 'Membre retiré du projet.', project_id: Number(projectId), user_id: targetUserId });
  } catch (error) {
    console.error('Retrait du membre impossible.', error);
    res.status(500).json({ message: 'Impossible de retirer le membre.' });
  }
};

export const transferProjectOwnership = async (req, res) => {
  const projectId = Number(req.params.projectId);
  const rawNewOwnerId = req.body?.userId;
  if (typeof rawNewOwnerId !== 'number' && (typeof rawNewOwnerId !== 'string' || !/^\d+$/.test(rawNewOwnerId))) {
    return res.status(400).json({ message: 'Membre invalide.' });
  }
  const newOwnerId = Number(rawNewOwnerId);
  if (!Number.isSafeInteger(newOwnerId) || newOwnerId < 1) return res.status(400).json({ message: 'Membre invalide.' });
  try {
    const db = await initDB();
    const actor = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, req.user.id]);
    if (!actor) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    if (actor.role !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut transférer le projet.' });
    if (newOwnerId === req.user.id) return res.status(400).json({ message: 'Le membre choisi est déjà propriétaire.' });
    const target = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, newOwnerId]);
    if (!target) return res.status(400).json({ message: 'Le nouveau propriétaire doit déjà être membre du projet.' });

    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.run("UPDATE project_members SET role = 'MEMBER' WHERE project_id = ? AND user_id = ?", [projectId, req.user.id]);
      await db.run("UPDATE project_members SET role = 'OWNER' WHERE project_id = ? AND user_id = ?", [projectId, newOwnerId]);
      await db.run('UPDATE projects SET owner_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newOwnerId, projectId]);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
    const io = req.app.get('io');
    if (io) io.to(`project:${projectId}`).emit('project_updated', { projectId });
    res.json({ message: 'Propriété du projet transférée.', project_id: projectId, owner_id: newOwnerId });
  } catch (error) {
    console.error('Transfert de propriété impossible.', error);
    res.status(500).json({ message: 'Impossible de transférer le projet.' });
  }
};

export const deleteProject = async (req, res) => {
  const projectId = Number(req.params.projectId);
  try {
    const db = await initDB();
    const owner = await db.get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    if (!owner) return res.status(404).json({ message: 'Projet introuvable.' });
    if (owner.owner_id !== req.user.id) return res.status(403).json({ message: 'Seul le propriétaire peut supprimer le projet.' });
    await db.run('DELETE FROM projects WHERE id = ?', [projectId]);
    const io = req.app.get('io');
    if (io) {
      const sockets = await io.in(`project:${projectId}`).fetchSockets();
      await Promise.all(sockets.map(async (socket) => {
        socket.emit('project_access_revoked', { projectId });
        await socket.leave(`project:${projectId}`);
      }));
    }
    res.json({ message: 'Projet supprimé.', project_id: projectId });
  } catch (error) {
    console.error('Suppression du projet impossible.', error);
    res.status(500).json({ message: 'Impossible de supprimer le projet.' });
  }
};
