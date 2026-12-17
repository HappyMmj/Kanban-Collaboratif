import { initDB } from '../config/db.js';
import { getClientOrigin } from '../config/security.js';
import { SESSION_COOKIE, getActiveSession, readCookie, revokeUserSessions } from './sessionService.js';

const projectRoom = (projectId) => `project:${projectId}`;

export function attachProjectSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const expectedOrigin = getClientOrigin();
      const { origin, host, 'x-forwarded-host': forwardedHost } = socket.handshake.headers;
      const expectedHost = new URL(expectedOrigin).host.toLowerCase();
      const requestHost = (host || forwardedHost || '').split(',')[0].trim().toLowerCase();
      const originIsAllowed = origin
        ? origin === expectedOrigin
        : socket.request.method === 'GET' && requestHost === expectedHost;
      if (!originIsAllowed) return next(new Error('Origine refusée.'));
      const token = readCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
      const session = await getActiveSession(token);
      if (!session) return next(new Error('Session invalide ou expirée.'));
      socket.data.userId = session.id;
      socket.data.username = session.username;
      socket.data.sessionId = session.sessionId;
      return next();
    } catch {
      return next(new Error('Impossible de vérifier la session.'));
    }
  });

  io.on('connection', (socket) => {
    // Each authenticated client gets a private room for account-level updates.
    socket.join(`user:${socket.data.userId}`);

    socket.on('join_project', async (payload, acknowledge) => {
      const ack = typeof acknowledge === 'function' ? acknowledge : () => {};
      const projectId = Number(payload?.projectId);
      if (!Number.isSafeInteger(projectId) || projectId < 1) {
        ack({ ok: false, message: 'Identifiant de projet invalide.' });
        return;
      }
      try {
        const db = await initDB();
        const membership = await db.get(
          'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
          [projectId, socket.data.userId]
        );
        if (!membership) {
          ack({ ok: false, message: 'Vous n’êtes pas membre de ce projet.' });
          return;
        }
        await socket.join(projectRoom(projectId));
        ack({ ok: true, projectId });
      } catch {
        ack({ ok: false, message: 'Impossible de rejoindre ce projet.' });
      }
    });

    socket.on('leave_project', (payload) => {
      const projectId = Number(payload?.projectId);
      if (Number.isSafeInteger(projectId) && projectId > 0) socket.leave(projectRoom(projectId));
    });

    socket.on('sync_board', async (payload) => {
      const projectId = Number(payload?.projectId);
      if (!Number.isSafeInteger(projectId) || projectId < 1 || !socket.rooms.has(projectRoom(projectId))) return;
      try {
        const db = await initDB();
        const membership = await db.get(
          'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
          [projectId, socket.data.userId]
        );
        if (!membership) {
          await socket.leave(projectRoom(projectId));
          return;
        }
        io.to(projectRoom(projectId)).emit('board_updated', { projectId });
      } catch {
        // A database error must never fall back to a global broadcast.
      }
    });
  });
}

export async function disconnectSessionSockets(io, sessionId) {
  if (!io || !sessionId) return;
  const sockets = await io.fetchSockets();
  const sessionSockets = sockets.filter((socket) => socket.data.sessionId === sessionId);
  await Promise.all(sessionSockets.map((socket) => socket.disconnect(true)));
}

export async function revokeUserSessionsAndSockets(io, userId) {
  const sessionIds = await revokeUserSessions(userId);
  await Promise.all(sessionIds.map((sessionId) => disconnectSessionSockets(io, sessionId)));
  return sessionIds.length;
}

export async function removeMemberFromProjectSockets(io, projectId, userId) {
  const room = projectRoom(Number(projectId));
  const sockets = await io.in(room).fetchSockets();
  const removedSockets = sockets.filter((socket) => Number(socket.data.userId) === Number(userId));
  await Promise.all(removedSockets.map(async (socket) => {
    socket.emit('project_access_revoked', { projectId: Number(projectId) });
    await socket.leave(room);
  }));
}
