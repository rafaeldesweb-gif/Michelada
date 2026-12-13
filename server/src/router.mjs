const required = (name, value) => { if (!value) throw new Error(`${name}_NOT_CONFIGURED`); return value; };

export const createRouterClient = ({ baseUrl, token }) => ({
  async request(path, options = {}) {
    required('ROUTER_API_BASE_URL', baseUrl);
    required('ROUTER_API_TOKEN', token);
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, { ...options, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(options.headers || {}) } });
    if (!response.ok) throw new Error(`ROUTER_${response.status}`);
    return response.status === 204 ? null : response.json();
  },
  async status() { return this.request('/api/status'); },
  async sessions() { return this.request('/api/sessions'); },
  async suspend(userId) { return this.request(`/api/users/${encodeURIComponent(userId)}/suspend`, { method: 'POST' }); },
});
