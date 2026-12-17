import { createHash } from 'node:crypto';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const windowMs = 15 * 60 * 1000;
const tooManyAttempts = { message: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.' };

export const loginIpLimiter = rateLimit({
  windowMs,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  identifier: 'login-ip',
  message: tooManyAttempts,
});

export const loginAccountLimiter = rateLimit({
  windowMs,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  identifier: 'login-account-ip',
  keyGenerator: (req) => {
    const ip = ipKeyGenerator(req.ip);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const emailKey = createHash('sha256').update(email || 'missing-email').digest('hex');
    return `${ip}:${emailKey}`;
  },
  skip: (req) => typeof req.body?.email !== 'string' || !req.body.email.trim(),
  message: tooManyAttempts,
});
