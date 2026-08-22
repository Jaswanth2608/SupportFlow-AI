const BASE_URL = import.meta.env.VITE_API_URL || '/api';

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const config = {
    headers: { 'Content-Type': 'application/json' },
    ...options,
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
