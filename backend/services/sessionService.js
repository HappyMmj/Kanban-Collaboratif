import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { initDB } from '../config/db.js';
import { assertSecurityConfig } from '../config/security.js';

export const SESSION_COOKIE = 'kanban_session';
export const CSRF_COOKIE = 'kanban_csrf';
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function readCookie(cookieHeader, name) {
  for (const entry of (cookieHeader || '').split(';')) {
    const separator = entry.indexOf('=');
    if (separator < 0 || entry.slice(0, separator).trim() !== name) continue;
    const value = entry.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

function cookieOptions() {
  return {
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  };
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(),
    httpOnly: true,
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

export function issueCsrfCookie(res) {
  const token = randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, {
    ...cookieOptions(),
    httpOnly: false,
    maxAge: SESSION_TTL_MS,
  });
  return token;
}

export async function createSession(user) {
  assertSecurityConfig();
  const db = await initDB();
  const sessionId = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const token = jwt.sign(
    { id: user.id, username: user.username, sid: sessionId },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  await db.run(
    'INSERT INTO auth_sessions (id, user_id, expires_at) VALUES (?, ?, ?)',
    [sessionId, user.id, expiresAt]
  );
  await db.run('DELETE FROM auth_sessions WHERE expires_at <= ?', [Date.now()]);
  return { token, sessionId };
}

export async function getActiveSession(token) {
  if (!token) return null;
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  if (!decoded.sid || !decoded.id) return null;
  const db = await initDB();
  const session = await db.get(
    'SELECT id, user_id, expires_at FROM auth_sessions WHERE id = ?',
    [decoded.sid]
  );
  if (!session || session.user_id !== decoded.id || session.expires_at <= Date.now()) return null;
  return { id: decoded.id, username: decoded.username, sessionId: session.id };
}

export async function revokeSession(sessionId) {
  if (!sessionId) return;
  const db = await initDB();
  await db.run('DELETE FROM auth_sessions WHERE id = ?', [sessionId]);
}

export async function revokeUserSessions(userId) {
  const db = await initDB();
  const sessions = await db.all('SELECT id FROM auth_sessions WHERE user_id = ?', [userId]);
  await db.run('DELETE FROM auth_sessions WHERE user_id = ?', [userId]);
  return sessions.map((session) => session.id);
}

