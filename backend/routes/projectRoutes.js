import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { createProject, getProject, getProjects } from '../controllers/projectController.js';
import { getProjectMembers, getProjectTasks, createProjectTask, updateProjectTask, deleteProjectTask } from '../controllers/taskController.js';
import { initDB } from '../config/db.js';
import { createProjectInvitation, listProjectInvitations, revokeProjectInvitation } from '../controllers/invitationController.js';
import { deleteProject, removeProjectMember, transferProjectOwnership } from '../controllers/projectMemberController.js';
import { validateRouteParam } from '../middlewares/requestValidation.js';

const router = express.Router();
for (const paramName of ['projectId', 'taskId', 'memberId', 'invitationId']) {
  router.param(paramName, validateRouteParam);
}
router.use(verifyToken);
router.get('/', getProjects);
router.post('/', createProject);
router.use('/:projectId/tasks', async (req, res, next) => {
  try {
    const db = await initDB();
    const membership = await db.get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!membership) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    req.projectRole = membership.role;
    next();
  } catch (error) {
    console.error('Vérification d’accès au projet impossible.', error);
    res.status(500).json({ message: 'Impossible de vérifier l’accès au projet.' });
  }
});
router.get('/:projectId/tasks', getProjectTasks);
router.post('/:projectId/tasks', createProjectTask);
router.put('/:projectId/tasks/:taskId', updateProjectTask);
router.delete('/:projectId/tasks/:taskId', deleteProjectTask);
router.post('/:projectId/invitations', createProjectInvitation);
router.get('/:projectId/invitations', listProjectInvitations);
router.delete('/:projectId/invitations/:invitationId', revokeProjectInvitation);
router.get('/:projectId/members', async (req, res, next) => {
  try {
    const db = await initDB();
    const membership = await db.get('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!membership) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    next();
  } catch (error) {
    console.error('Vérification d’accès aux membres impossible.', error);
    res.status(500).json({ message: 'Impossible de vérifier l’accès au projet.' });
  }
}, getProjectMembers);
router.delete('/:projectId/members/:memberId', removeProjectMember);
router.put('/:projectId/owner', transferProjectOwnership);
router.delete('/:projectId', deleteProject);
router.get('/:projectId', getProject);

export default router;
