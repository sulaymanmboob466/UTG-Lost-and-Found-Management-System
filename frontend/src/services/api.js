const TOKEN_KEY = 'utg_lf_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

let unauthorizedHandler = null;

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, { method = 'GET', body, token, skipAuthRedirect = false } = {}) {
  const headers = {};
  const authToken = token ?? getStoredToken();

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const message = data?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      searchParams.set(key, String(value).trim());
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const lookupApi = {
  getCampuses: () => request('/api/campuses'),
  getFaculties: (campusId) => request(`/api/faculties${buildQuery({ campus: campusId })}`),
};

export const authApi = {
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: payload, skipAuthRedirect: true }),
  verifyEmail: (token) =>
    request('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
      skipAuthRedirect: true,
    }),
  resendVerification: (email) =>
    request('/api/auth/resend-verification', {
      method: 'POST',
      body: { email },
      skipAuthRedirect: true,
    }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: payload, skipAuthRedirect: true }),
  logout: () => request('/api/auth/logout', { method: 'POST', skipAuthRedirect: true }),
  getMe: () => request('/api/auth/me'),
};

export const itemApi = {
  listItems: (params) => request(`/api/items${buildQuery(params)}`),
  getMyItems: () => request('/api/items/my'),
  getItemById: (id) => request(`/api/items/${id}`),
  createItem: (formData) => request('/api/items', { method: 'POST', body: formData }),
  updateItem: (id, formData) => request(`/api/items/${id}`, { method: 'PATCH', body: formData }),
  deleteItem: (id) => request(`/api/items/${id}`, { method: 'DELETE' }),
  awaitHandover: (id, expectedOffice) =>
    request(`/api/items/${id}/await-handover`, {
      method: 'PATCH',
      body: expectedOffice ? { expectedOffice } : {},
    }),
  receiveItem: (id, intakeNotes) =>
    request(`/api/items/${id}/receive`, {
      method: 'PATCH',
      body: { intakeNotes: intakeNotes || '' },
    }),
  releaseItem: (id, payload) =>
    request(`/api/items/${id}/release`, {
      method: 'PATCH',
      body: payload,
    }),
  closeItem: (id) => request(`/api/items/${id}/close`, { method: 'PATCH' }),
  getItemClaims: (id) => request(`/api/items/${id}/claims`),
};

export const claimApi = {
  submitClaim: (payload) => request('/api/claims', { method: 'POST', body: payload }),
  getMyClaims: () => request('/api/claims/my'),
  listClaims: (params) => request(`/api/claims${buildQuery(params)}`),
  reviewClaim: (id, payload) =>
    request(`/api/claims/${id}/review`, { method: 'PATCH', body: payload }),
};

export const officerApi = {
  getSummary: () => request('/api/officer/summary'),
};

export const adminApi = {
  getSummary: (params) => request(`/api/admin/summary${buildQuery(params)}`),
  listOfficers: (params) => request(`/api/admin/officers${buildQuery(params)}`),
  createOfficer: (payload) => request('/api/admin/officers', { method: 'POST', body: payload }),
  updateOfficer: (id, payload) =>
    request(`/api/admin/officers/${id}`, { method: 'PATCH', body: payload }),
};
