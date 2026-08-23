/**
 * API client. All app requests go through here.
 *
 * VITE_API_URL may be either:
 *   - the backend origin, e.g. https://supportflow-ai-m8d2.onrender.com
 *   - the API prefix,     e.g. https://supportflow-ai-m8d2.onrender.com/api
 * Both are normalized to end with /api so routes like /auth/me become /api/auth/me.
 *
 * Locally, leave VITE_API_URL unset to use the Vite /api proxy.
 */

const PRODUCTION_BACKEND_ORIGIN = 'https://supportflow-ai-m8d2.onrender.com';

function apiBase() {
  const configured = String(import.meta.env.VITE_API_URL || '').trim();
  const fallback = import.meta.env.PROD ? PRODUCTION_BACKEND_ORIGIN : '/api';
  return normalizeApiBase(configured || fallback);
}

export function normalizeApiBase(raw) {
  let base = String(raw || '').trim().replace(/\/+$/, '');
  if (!base) return '/api';

  if (base === '/api' || base.endsWith('/api')) return base;

  try {
    const url = new URL(base);
    const path = url.pathname.replace(/\/+$/, '');
    if (!path || path === '/') return `${url.origin}/api`;
    return `${url.origin}${path}`;
  } catch {
    return base.startsWith('/') ? base : `/${base}`;
  }
}

const SESSION_TOKEN_KEY = 'sf_session_token';

export function persistSessionToken(token) {
  try {
    if (token) localStorage.setItem(SESSION_TOKEN_KEY, token);
    else localStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // private mode
  }
}

function sessionToken() {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

function buildHeaders(method, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  const upper = String(method || 'GET').toUpperCase();
  const hasBody = upper !== 'GET' && upper !== 'HEAD';
  if (hasBody && headers['Content-Type'] == null && headers['content-type'] == null) {
    headers['Content-Type'] = 'application/json';
  }
  const token = sessionToken();
  if (token && headers.Authorization == null && headers.authorization == null) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function request(endpoint, options = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${apiBase()}${path}`;
  const { headers: extraHeaders, ...rest } = options;
  const config = {
    credentials: 'include',
    headers: buildHeaders(rest.method, extraHeaders),
    ...rest,
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new Error('Failed to reach the API. Confirm the backend is running and VITE_API_URL points at it.');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: 'Request failed' } }));
    throw new Error(error.error?.message || 'Request failed');
  }
  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  auth: {
    signup: (data) => request('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
    login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    logout: () => request('/auth/logout', { method: 'POST', body: JSON.stringify({}) }),
    me: () => request('/auth/me'),
    updateMe: (data) => request('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),
    google: (data) => request('/auth/google', { method: 'POST', body: JSON.stringify(data) }),
  },
  tickets: {
    list: (params) => request(`/tickets?${new URLSearchParams(params)}`),
    get: (id) => request(`/tickets/${id}`),
    create: (data) => request('/tickets', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
    analyze: (id) => request(`/tickets/${id}/analyze`, { method: 'POST' }),
    getAnalysis: (id) => request(`/tickets/${id}/analysis`),
    updateStatus: (id, data) => request(`/tickets/${id}/status`, { method: 'PATCH', body: JSON.stringify(data) }),
    sendMessage: (id, data) => request(`/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify(data) }),
    startWorking: (id, data) => request(`/tickets/${id}/actions/start`, { method: 'POST', body: JSON.stringify(data) }),
    requestInfo: (id, data) => request(`/tickets/${id}/actions/request-info`, { method: 'POST', body: JSON.stringify(data) }),
    resolve: (id, data) => request(`/tickets/${id}/actions/resolve`, { method: 'POST', body: JSON.stringify(data) }),
    close: (id, data) => request(`/tickets/${id}/actions/close`, { method: 'POST', body: JSON.stringify(data) }),
    escalate: (id, data) => request(`/tickets/${id}/actions/escalate`, { method: 'POST', body: JSON.stringify(data) }),
    applyRecommendation: (id, data) => request(`/tickets/${id}/actions/apply-recommendation`, { method: 'POST', body: JSON.stringify(data) }),
    submitFeedback: (id, data) => request(`/tickets/${id}/feedback`, { method: 'POST', body: JSON.stringify(data) }),
  },
  notifications: {
    list: (params = {}) => request(`/notifications?${new URLSearchParams(params)}`),
    markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () => request('/notifications/read-all', { method: 'PATCH' }),
    remove: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),
  },
  knowledge: {
    list: (params) => request(`/knowledge?${new URLSearchParams(params)}`),
    get: (id) => request(`/knowledge/${id}`),
    create: (data) => request('/knowledge', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/knowledge/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/knowledge/${id}`, { method: 'DELETE' }),
  },
  analytics: {
    get: () => request('/analytics'),
  },
};
