import express from 'express';
import { currentUser, csrfReady, login, logout, register } from '../controllers/authController.js';
import { loginAccountLimiter, loginIpLimiter } from '../middlewares/loginRateLimiter.js';
import { verifyToken } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', loginIpLimiter, loginAccountLimiter, login);
router.get('/csrf', csrfReady);
router.get('/me', verifyToken, currentUser);
router.post('/logout', logout);

export default router;
