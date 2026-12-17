import bcrypt from 'bcryptjs';
import { initDB } from '../config/db.js';
import { validateNewPassword } from '../services/passwordPolicy.js';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSession,
  getActiveSession,
  issueCsrfCookie,
  readCookie,
  revokeSession,
  setSessionCookie,
} from '../services/sessionService.js';
import { disconnectSessionSockets } from '../services/projectSockets.js';

export const register = async (req, res) => {
  try {
    const { username, email, password } = req.body ?? {};
    if (typeof username !== 'string' || !username.trim() || username.trim().length > 40 ||
        typeof email !== 'string' || !email.trim() || email.trim().length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof password !== 'string') {
      return res.status(400).json({ message: 'Tous les champs sont requis.' });
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    const passwordError = validateNewPassword(password, { username: cleanUsername, email: cleanEmail });
    if (passwordError) return res.status(400).json({ message: passwordError });

    const db = await initDB();
    const existingUser = await db.get(
      'SELECT * FROM users WHERE email = ? OR username = ?',
      [cleanEmail, cleanUsername]
    );

    if (existingUser) {
      return res.status(400).json({ message: 'Utilisateur ou email déjà utilisé.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [cleanUsername, cleanEmail, hashedPassword]
    );

    res.status(201).json({
      message: 'Compte créé avec succès.',
      userId: result.lastID
    });
  } catch (error) {
    console.error('Inscription impossible.', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || email.trim().length > 254 || typeof password !== 'string' || !email.trim() || !password || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Email ou mot de passe incorrect.' });
    }
    const db = await initDB();

    const user = await db.get('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (!user) {
      return res.status(400).json({ message: 'Email ou mot de passe incorrect.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Email ou mot de passe incorrect.' });
    }

    const { token } = await createSession(user);
    setSessionCookie(res, token);
    issueCsrfCookie(res);
    res.json({
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (error) {
    console.error('Connexion impossible.', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
};

export function csrfReady(req, res) {
  issueCsrfCookie(res);
  res.json({ ready: true });
}

export function currentUser(req, res) {
  res.json({ user: req.user });
}

export async function logout(req, res) {
  try {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const session = await getActiveSession(token);
    if (session) {
      await revokeSession(session.sessionId);
      await disconnectSessionSockets(req.app.get('io'), session.sessionId);
    }
    clearSessionCookie(res);
    issueCsrfCookie(res);
    return res.status(204).end();
  } catch {
    return res.status(500).json({ message: 'Impossible de fermer la session. Réessayez.' });
  }
}
