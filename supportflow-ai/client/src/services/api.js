function apiBase() {
  const raw = String(import.meta.env.VITE_API_URL || '/api').trim();
  return raw.replace(/\/+$/, '') || '/api';
}

async function request(endpoint, options = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${apiBase()}${path}`;
  const { headers: extraHeaders, ...rest } = options;
  const config = {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    ...rest,
  };

  const response = await fetch(url, config);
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
