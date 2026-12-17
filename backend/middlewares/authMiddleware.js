import { SESSION_COOKIE, getActiveSession, readCookie } from '../services/sessionService.js';

export const verifyToken = async (req, res, next) => {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) {
    return res.status(401).json({ message: 'Accès refusé. Token manquant.' });
  }

  let session;
  try {
    session = await getActiveSession(token);
  } catch {
    return res.status(500).json({ message: 'Impossible de vérifier la session.' });
  }
  if (!session) return res.status(401).json({ message: 'Session invalide ou expirée.' });
  req.user = { id: session.id, username: session.username };
  req.sessionId = session.sessionId;
  return next();
};
