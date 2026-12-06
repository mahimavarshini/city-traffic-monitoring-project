const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.detail || err.message || message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  // System & Dashboard
  getSystemStatus: () => request('/system/status'),
  getOverview: () => request('/dashboard/overview'),
  simulateSensorTick: () => request('/telemetry/simulate', { method: 'POST' }),

  // Zones & Authorities
  listZones: () => request('/zones'),
  createZone: (data) => request('/zones', { method: 'POST', body: JSON.stringify(data) }),
  updateZone: (id, data) => request(`/zones/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  listAuthorities: () => request('/authorities'),
  createAuthority: (data) => request('/authorities', { method: 'POST', body: JSON.stringify(data) }),

  // Vehicles
  listVehicles: (params = {}) => {
    const q = new URLSearchParams();
    if (params.zone_id) q.set('zone_id', params.zone_id);
    if (params.status) q.set('status', params.status);
    const qs = q.toString();
    return request(`/vehicles${qs ? `?${qs}` : ''}`);
  },
  createVehicle: (data) => request('/vehicles', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicle: (id, data) => request(`/vehicles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteVehicle: (id) => request(`/vehicles/${id}`, { method: 'DELETE' }),

  // Accidents
  listAccidents: (params = {}) => {
    const q = new URLSearchParams();
    if (params.zone_id) q.set('zone_id', params.zone_id);
    if (params.status) q.set('status', params.status);
    const qs = q.toString();
    return request(`/accidents${qs ? `?${qs}` : ''}`);
  },
  createAccident: (data) => request('/accidents', { method: 'POST', body: JSON.stringify(data) }),
  updateAccident: (id, data) => request(`/accidents/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAccident: (id) => request(`/accidents/${id}`, { method: 'DELETE' }),

  // Congestion & Reports
  listCongestion: (zoneId) => request(`/congestion${zoneId ? `?zone_id=${zoneId}` : ''}`),
  listReports: () => request('/reports'),
  generateReport: (data) => request('/reports/generate', { method: 'POST', body: JSON.stringify(data) }),

  // AI Intelligence
  getAIPredictions: () => request('/ai/predictions'),
  optimizeSignal: (zoneId) => request(`/ai/optimize-signal/${zoneId}`, { method: 'POST' }),
  getRouteAdvice: (data) => request('/ai/route-advisor', { method: 'POST', body: JSON.stringify(data) }),
  askCopilot: (question) => request('/ai/copilot', { method: 'POST', body: JSON.stringify({ question }) }),
};
