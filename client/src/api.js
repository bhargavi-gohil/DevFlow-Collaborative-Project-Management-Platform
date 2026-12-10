const API_BASE = '/api/v1';
const organizationRequests = new Map();
let sessionRequest;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('The server returned an unreadable response', response.status);
  }

  if (!response.ok || payload.success !== true) {
    throw new ApiError(payload.message || `Request failed (${response.status})`, response.status);
  }

  return payload.data;
}

export function registerAccount(credentials) {
  return request('/auth/register', { method: 'POST', body: credentials });
}

export function login(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials });
}

export function restoreSession() {
  if (sessionRequest) return sessionRequest;
  sessionRequest = request('/auth/session').finally(() => { sessionRequest = undefined; });
  return sessionRequest;
}

export function logout() {
  return request('/auth/logout', { method: 'POST' });
}

export function getOrganizations(userId) {
  const pending = organizationRequests.get(userId);
  if (pending) return pending;

  const requestPromise = request('/organizations')
    .then((data) => data.organizations)
    .finally(() => organizationRequests.delete(userId));
  organizationRequests.set(userId, requestPromise);
  return requestPromise;
}

export function selectOrganization(organizationId) {
  return request(`/organizations/${encodeURIComponent(organizationId)}/select`, {
    method: 'POST'
  });
}
