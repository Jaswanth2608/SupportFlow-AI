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
    createWithPdf: (formData) => {
      const url = `${BASE_URL}/tickets`;
      return fetch(url, { method: 'POST', credentials: 'include', body: formData })
        .then(async (response) => {
          if (!response.ok) {
            const error = await response.json().catch(() => ({ error: { message: 'Request failed' } }));
            throw new Error(error.error?.message || 'Request failed');
          }
          return response.json();
        });
    },
    update: (id, data) => request(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
    analyze: (id) => request(`/tickets/${id}/analyze`, { method: 'POST' }),
    getAnalysis: (id) => request(`/tickets/${id}/analysis`),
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
