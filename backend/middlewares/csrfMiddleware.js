import { timingSafeEqual } from 'node:crypto';
import { CSRF_COOKIE, readCookie } from '../services/sessionService.js';
import { getClientOrigin } from '../config/security.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function configuredClientOrigin() {
  return getClientOrigin();
}

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  if (req.get('origin') !== configuredClientOrigin()) {
    return res.status(403).json({ message: 'Origine de la requête refusée.' });
  }

  const cookieToken = readCookie(req.headers.cookie, CSRF_COOKIE);
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken) {
    return res.status(403).json({ message: 'Jeton CSRF manquant.' });
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);
  if (cookieBuffer.length !== headerBuffer.length || !timingSafeEqual(cookieBuffer, headerBuffer)) {
    return res.status(403).json({ message: 'Jeton CSRF invalide.' });
  }

  return next();
}
