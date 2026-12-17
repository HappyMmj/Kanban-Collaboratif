import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { io as createSocket } from 'socket.io-client';
import dotenv from 'dotenv';
import pg from 'pg';
import { runMigrations } from '../migrations/runner.js';
import { resetDB } from '../config/db.js';

const backendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let clientOrigin = 'http://localhost:5173';
const wait = (ms) => new Promise((resolveWait) => setTimeout(resolveWait, ms));
const integrationJwtSecret = randomBytes(48).toString('base64');
dotenv.config({ path: resolve(backendDir, '.env') });

function databaseTarget(connectionString) {
  const url = new URL(connectionString);
  return [url.protocol, url.hostname, url.port, decodeURIComponent(url.username), url.pathname].join('|');
}

async function prepareTestDatabase() {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  const applicationDatabaseUrl = process.env.DATABASE_URL;
  if (!testDatabaseUrl) throw new Error('Définis TEST_DATABASE_URL vers un projet PostgreSQL de test distinct avant npm test.');
  if (!applicationDatabaseUrl || databaseTarget(testDatabaseUrl) === databaseTarget(applicationDatabaseUrl)) {
    throw new Error('TEST_DATABASE_URL doit cibler une base différente de DATABASE_URL; la base applicative sera protégée.');
  }

  const pool = new pg.Pool({ connectionString: testDatabaseUrl, ssl: { rejectUnauthorized: false }, max: 5 });
  try {
    await runMigrations(pool);
    const secondRun = await runMigrations(pool);
    assert.deepEqual(secondRun, [], 'migrations must be safely repeatable');
    await pool.query(`
      TRUNCATE TABLE tasks, invitation_responses, project_invitations,
        project_members, projects, auth_sessions, users
      RESTART IDENTITY CASCADE
    `);
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

async function getFreePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()));
  return port;
}

async function startApi({ port, cwd }) {
  const child = spawn(process.execPath, [resolve(backendDir, 'server.js')], {
    cwd,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      PORT: String(port),
      JWT_SECRET: integrationJwtSecret,
      CLIENT_URL: clientOrigin,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });

  const baseUrl = `http://127.0.0.1:${port}/api`;
  let lastStatus = 'not reachable';
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`API did not start:\n${output}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`);
      lastStatus = String(response.status);
      if (response.ok) return { child, baseUrl, getOutput: () => output };
    } catch {
      await wait(100);
    }
  }
  child.kill('SIGTERM');
  throw new Error(`API startup timed out (HTTP ${lastStatus}):\n${output}`);
}

class ApiClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  async request(method, path, body, origin = clientOrigin) {
    const headers = { Origin: origin };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      if (!this.cookies.has('kanban_csrf')) await this.request('GET', '/auth/csrf');
      headers['X-CSRF-Token'] = this.cookies.get('kanban_csrf');
      headers.Cookie = this.cookieHeader();
    }
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.lastSetCookies = response.headers.getSetCookie?.() || [];
    for (const setCookie of this.lastSetCookies) {
      const [pair, ...attributes] = setCookie.split(';');
      const separator = pair.indexOf('=');
      if (separator < 0) continue;
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute))) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    let data = null;
    if (response.status !== 204) {
      try { data = await response.json(); } catch { data = null; }
    }
    return { response, data };
  }

  async register(username, email) {
    return this.request('POST', '/auth/register', { username, email, password: 'Correct horse team project 2026!' });
  }

  async login(email) {
    return this.request('POST', '/auth/login', { email, password: 'Correct horse team project 2026!' });
  }
}

function connectSocket({ port, cookie, origin = clientOrigin, includeOrigin = true, host, transports = ['websocket'] }) {
  const socket = createSocket(`http://127.0.0.1:${port}`, {
    transports,
    extraHeaders: {
      ...(includeOrigin ? { Origin: origin } : {}),
      ...(host ? { Host: host } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    reconnection: false,
    timeout: 2500,
  });
  return new Promise((resolveConnection, rejectConnection) => {
    const timer = setTimeout(() => {
      socket.disconnect();
      rejectConnection(new Error('Socket connection timed out.'));
    }, 3000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolveConnection(socket);
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timer);
      socket.disconnect();
      rejectConnection(error);
    });
  });
}

function joinProject(socket, projectId) {
  return new Promise((resolveAck, rejectAck) => {
    socket.timeout(2500).emit('join_project', { projectId }, (error, result) => {
      if (error) rejectAck(error);
      else resolveAck(result);
    });
  });
}

test('API and Socket.IO reject cross-project and unauthorized actions', async (t) => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalResetFlag = process.env.ALLOW_DEMO_DB_RESET;
  process.env.NODE_ENV = 'production';
  delete process.env.ALLOW_DEMO_DB_RESET;
  await assert.rejects(resetDB(), /Opération destructive refusée/, 'database reset is forbidden outside explicit development mode');
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalResetFlag === undefined) delete process.env.ALLOW_DEMO_DB_RESET;
  else process.env.ALLOW_DEMO_DB_RESET = originalResetFlag;

  const testPool = await prepareTestDatabase();
  const cwd = await mkdtemp(`${tmpdir()}/kanban-security-`);
  const port = await getFreePort();
  clientOrigin = `http://127.0.0.1:${port}`;
  let child;
  let aliceSocket;
  let bobSocket;
  try {
    const running = await startApi({ port, cwd });
    child = running.child;
    const appOrigin = running.baseUrl.replace(/\/api$/, '');
    const homepage = await fetch(appOrigin);
    const homepageHtml = await homepage.text();
    assert.match(homepageHtml, /<div id="root"><\/div>/, 'the backend serves the built React app at the same origin');
    const scriptAssetPath = homepageHtml.match(/src="([^"]+\.js)"/)?.[1];
    assert.ok(scriptAssetPath, 'the SPA entry script is included in the homepage');
    assert.equal((await fetch(`${appOrigin}${scriptAssetPath}`)).status, 200, 'built frontend assets are served by Express');
    const health = await fetch(`${appOrigin}/health`);
    assert.equal(health.status, 200, 'the Render health check is available');
    assert.deepEqual(await health.json(), { status: 'ok' });
    const missingApiRoute = await fetch(`${running.baseUrl}/route-that-does-not-exist`);
    assert.equal(missingApiRoute.status, 404);
    assert.match(missingApiRoute.headers.get('content-type') || '', /application\/json/, 'unknown API routes stay API responses, not SPA HTML');
    const alice = new ApiClient(running.baseUrl);
    const bob = new ApiClient(running.baseUrl);
    const carol = new ApiClient(running.baseUrl);

    const shortPassword = await alice.request('POST', '/auth/register', { username: 'Short', email: 'short@example.test', password: 'too-short' });
    assert.equal(shortPassword.response.status, 400, 'short passwords must be rejected');
    const oversizedPassword = await alice.request('POST', '/auth/register', { username: 'Long', email: 'long@example.test', password: 'p'.repeat(73) });
    assert.equal(oversizedPassword.response.status, 400, 'bcrypt inputs over 72 bytes must be rejected');
    assert.equal((await alice.register('Alice', 'alice@example.test')).response.status, 201, running.getOutput());
    assert.equal((await bob.register('Bob', 'bob@example.test')).response.status, 201);
    assert.equal((await carol.register('Carol', 'carol@example.test')).response.status, 201);
    assert.equal((await alice.login('alice@example.test')).response.status, 200);
    assert.match(alice.lastSetCookies.find((cookie) => cookie.startsWith('kanban_session=')), /httponly/i, 'session cookies must be HttpOnly');
    assert.match(alice.lastSetCookies.find((cookie) => cookie.startsWith('kanban_session=')), /samesite=lax/i, 'session cookies must use SameSite=Lax');
    assert.equal((await bob.login('bob@example.test')).response.status, 200);
    assert.equal((await carol.login('carol@example.test')).response.status, 200);
    const unknownAccountFailure = await alice.request('POST', '/auth/login', { email: 'missing@example.test', password: 'some incorrect password' });
    const wrongPasswordFailure = await alice.request('POST', '/auth/login', { email: 'alice@example.test', password: 'some incorrect password' });
    assert.equal(unknownAccountFailure.data.message, wrongPasswordFailure.data.message, 'login errors must not reveal whether an account exists');

    assert.equal((await fetch(`${running.baseUrl}/projects/1`, { headers: { Origin: clientOrigin } })).status, 401, 'requests without a session must be rejected');

    const aliceProjectResponse = await alice.request('POST', '/projects', { name: 'Alice project', description: '' });
    const aliceProjectId = aliceProjectResponse.data.id;
    const bobProjectResponse = await bob.request('POST', '/projects', { name: 'Bob project', description: '' });
    const bobProjectId = bobProjectResponse.data.id;
    assert.equal(aliceProjectResponse.response.status, 201);
    assert.equal(bobProjectResponse.response.status, 201);

    assert.equal((await bob.request('GET', `/projects/${aliceProjectId}`)).response.status, 404, 'a non-member cannot read another project');
    assert.equal((await bob.request('POST', `/projects/${aliceProjectId}/tasks`, { title: 'Unauthorized' })).response.status, 404, 'a non-member cannot create tasks');
    assert.equal((await carol.request('GET', `/projects/${bobProjectId}/members`)).response.status, 404, 'a non-member cannot list members');

    const invite = await alice.request('POST', `/projects/${aliceProjectId}/invitations`, {});
    assert.equal(invite.response.status, 201);
    assert.equal((await bob.request('GET', `/invitations/${invite.data.url.split('/').at(-1)}`)).response.status, 200);
    assert.equal((await bob.request('POST', `/invitations/${invite.data.id}/accept`, {})).response.status, 200);
    assert.equal((await bob.request('POST', `/invitations/${invite.data.id}/accept`, {})).response.status, 410, 'an accepted invitation cannot be reused');
    assert.equal((await bob.request('POST', `/projects/${aliceProjectId}/invitations`, {})).response.status, 403, 'members cannot create invitations');
    assert.equal((await bob.request('PUT', `/projects/${aliceProjectId}/owner`, { userId: 2 })).response.status, 403, 'members cannot transfer project ownership');
    assert.equal((await bob.request('DELETE', `/projects/${aliceProjectId}`)).response.status, 403, 'members cannot delete the project');

    const foreignAssignee = await alice.request('POST', `/projects/${aliceProjectId}/tasks`, { title: 'Invalid assignee', assignee_id: 3 });
    assert.equal(foreignAssignee.response.status, 400, 'assignees outside the project must be rejected');
    const task = await alice.request('POST', `/projects/${aliceProjectId}/tasks`, { title: 'Assigned to Bob', assignee_id: 2 });
    assert.equal(task.response.status, 201);
    assert.equal((await bob.request('PUT', `/projects/${aliceProjectId}/tasks/${task.data.id}`, { assignee_id: 1 })).response.status, 403, 'members cannot assign tasks to others');
    assert.equal((await bob.request('PUT', `/projects/${aliceProjectId}/tasks/not-an-id`, { status: 'DONE' })).response.status, 400, 'malformed route identifiers must be rejected');

    const revoked = await alice.request('POST', `/projects/${aliceProjectId}/invitations`, {});
    assert.equal(revoked.response.status, 201);
    assert.equal((await alice.request('DELETE', `/projects/${aliceProjectId}/invitations/${revoked.data.id}`)).response.status, 200);
    const revokedToken = revoked.data.url.split('/').at(-1);
    assert.equal((await carol.request('GET', `/invitations/${revokedToken}`)).data.status, 'REVOKED');
    assert.equal((await bob.request('POST', `/invitations/${revokedToken}/respond`, { response: 'accept' })).response.status, 410);

    const expired = await alice.request('POST', `/projects/${aliceProjectId}/invitations`, {});
    assert.equal(expired.response.status, 201);
    await testPool.query("UPDATE project_invitations SET expires_at = '2000-01-01T00:00:00.000Z' WHERE id = $1", [expired.data.id]);
    const expiredToken = expired.data.url.split('/').at(-1);
    assert.equal((await carol.request('GET', `/invitations/${expiredToken}`)).data.status, 'EXPIRED');
    assert.equal((await bob.request('POST', `/invitations/${expiredToken}/respond`, { response: 'accept' })).response.status, 410);

    const badOrigin = await alice.request('POST', '/projects', { name: 'Cross origin' }, 'https://untrusted.example');
    assert.equal(badOrigin.response.status, 403, 'cross-origin state changes must be rejected');
    assert.equal(badOrigin.response.headers.get('access-control-allow-origin'), clientOrigin, 'CORS grants only the configured origin');

    await assert.rejects(connectSocket({ port }), 'unauthenticated Socket.IO connections must fail');
    await assert.rejects(connectSocket({ port, cookie: 'kanban_session=forged-token' }), 'forged session cookies must fail');
    await assert.rejects(connectSocket({ port, cookie: alice.cookieHeader(), origin: 'https://untrusted.example' }), 'untrusted Socket.IO origins must fail');
    await assert.rejects(connectSocket({ port, cookie: alice.cookieHeader(), includeOrigin: false, host: 'untrusted.example' }), 'missing Origin with a foreign Host must fail');
    const sameOriginSocket = await connectSocket({ port, cookie: alice.cookieHeader(), includeOrigin: false, transports: ['polling'] });
    sameOriginSocket.disconnect();
    aliceSocket = await connectSocket({ port, cookie: alice.cookieHeader() });
    bobSocket = await connectSocket({ port, cookie: bob.cookieHeader() });
    assert.deepEqual(await joinProject(aliceSocket, aliceProjectId), { ok: true, projectId: aliceProjectId });
    assert.deepEqual(await joinProject(bobSocket, aliceProjectId), { ok: true, projectId: aliceProjectId });
    const carolSocket = await connectSocket({ port, cookie: carol.cookieHeader() });
    assert.equal((await joinProject(carolSocket, aliceProjectId)).ok, false, 'non-members cannot join a project room');
    carolSocket.disconnect();

    const revokedEvent = once(bobSocket, 'project_access_revoked');
    assert.equal((await alice.request('DELETE', `/projects/${aliceProjectId}/members/2`)).response.status, 200);
    await revokedEvent;
    assert.equal((await bob.request('GET', `/projects/${aliceProjectId}/tasks`)).response.status, 404, 'removed members lose HTTP access');
    assert.equal((await joinProject(bobSocket, aliceProjectId)).ok, false, 'removed members cannot rejoin the project room');

    let boardUpdates = 0;
    aliceSocket.on('board_updated', () => { boardUpdates += 1; });
    bobSocket.emit('sync_board', { projectId: aliceProjectId });
    await wait(250);
    assert.equal(boardUpdates, 0, 'removed members cannot trigger board broadcasts');

    const logoutDisconnected = once(aliceSocket, 'disconnect');
    assert.equal((await alice.request('POST', '/auth/logout', {})).response.status, 204);
    await logoutDisconnected;
    assert.equal((await alice.request('GET', '/auth/me')).response.status, 401, 'logout revokes the active HTTP session');

    let lastFailedLogin;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      lastFailedLogin = await carol.request('POST', '/auth/login', { email: 'rate-limit@example.test', password: 'incorrect password' });
      if (attempt < 10) assert.equal(lastFailedLogin.response.status, 400);
    }
    assert.equal(lastFailedLogin.response.status, 429, 'repeated failed logins are rate limited');

    bobSocket?.disconnect();
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit');
    }
    const restarted = await startApi({ port, cwd });
    child = restarted.child;
    assert.equal((await bob.request('GET', '/auth/me')).response.status, 200, 'sessions persist across API restarts');
    assert.equal((await bob.request('GET', `/projects/${bobProjectId}`)).response.status, 200, 'project data persists across API restarts');
    t.diagnostic('All authorization and persistence scenarios passed against the isolated PostgreSQL test database.');
  } finally {
    aliceSocket?.disconnect();
    bobSocket?.disconnect();
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([once(child, 'exit'), wait(1500)]);
      if (child.exitCode === null) child.kill('SIGKILL');
    }
    await rm(cwd, { recursive: true, force: true });
    await testPool.end();
  }
});
