import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

const safeMethods = new Set(['get', 'head', 'options']);
let csrfBootstrap = null;

function readCsrfCookie() {
  const cookie = document.cookie.split('; ').find((part) => part.startsWith('kanban_csrf='));
  return cookie ? decodeURIComponent(cookie.slice('kanban_csrf='.length)) : null;
}

async function ensureCsrfCookie() {
  let token = readCsrfCookie();
  if (token) return token;
  if (!csrfBootstrap) {
    csrfBootstrap = api.get('/auth/csrf').finally(() => { csrfBootstrap = null; });
  }
  await csrfBootstrap;
  token = readCsrfCookie();
  if (!token) throw new Error('Impossible d’initialiser la protection CSRF.');
  return token;
}

api.interceptors.request.use(async (config) => {
  config.withCredentials = true;
  const method = (config.method || 'get').toLowerCase();
  if (!safeMethods.has(method)) {
    config.headers['X-CSRF-Token'] = await ensureCsrfCookie();
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) window.dispatchEvent(new Event('kanban:session-expired'));
    return Promise.reject(error);
  }
);

export default api;
