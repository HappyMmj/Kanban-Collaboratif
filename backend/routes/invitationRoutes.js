import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { getInvitationByToken, getPendingInvitations, respondToInvitation } from '../controllers/invitationController.js';

const router = express.Router();
router.get('/pending', verifyToken, getPendingInvitations);
router.post('/:invitationId/accept', verifyToken, (req, res, next) => { req.body = { ...req.body, response: 'accept' }; next(); }, respondToInvitation);
router.post('/:invitationId/decline', verifyToken, (req, res, next) => { req.body = { ...req.body, response: 'decline' }; next(); }, respondToInvitation);
router.get('/:token', (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return next();
  return verifyToken(req, res, next);
}, getInvitationByToken);
router.post('/:token/respond', verifyToken, respondToInvitation);

export default router;
