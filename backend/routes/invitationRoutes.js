import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { SESSION_COOKIE, readCookie } from '../services/sessionService.js';
import { getInvitationByToken, getPendingInvitations, respondToInvitation } from '../controllers/invitationController.js';
import { validateRouteParam } from '../middlewares/requestValidation.js';

const router = express.Router();
router.param('invitationId', validateRouteParam);
router.param('token', validateRouteParam);
router.get('/pending', verifyToken, getPendingInvitations);
router.post('/:invitationId/accept', verifyToken, (req, res, next) => { req.body = { ...req.body, response: 'accept' }; next(); }, respondToInvitation);
router.post('/:invitationId/decline', verifyToken, (req, res, next) => { req.body = { ...req.body, response: 'decline' }; next(); }, respondToInvitation);
router.get('/:token', (req, res, next) => {
  const sessionCookie = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!sessionCookie) return next();
  return verifyToken(req, res, next);
}, getInvitationByToken);
router.post('/:token/respond', verifyToken, respondToInvitation);

export default router;
