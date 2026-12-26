import { AUTH_EVENT, clearToken, getToken } from './token.js';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

// Tracks write requests currently in flight, keyed by method + path + body.
// A repeated identical write (e.g. a double-click) reuses the pending promise
// instead of firing a second request, so an operation can never run twice.
const inFlightWrites = new Map();

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function sendRequest(path, { method, body, headers, signal }) {
  const token = getToken();

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (response.status === 401 && token) {
    clearToken();
    window.dispatchEvent(new Event(AUTH_EVENT));
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(payload?.error?.message ?? response.statusText, response.status, payload);
  }

  return payload;
}

export function apiRequest(path, { method = 'GET', body, headers, signal } = {}) {
  if (method === 'GET') return sendRequest(path, { method, headers, signal });

  const key = `${method} ${path} ${body === undefined ? '' : JSON.stringify(body)}`;
  const pending = inFlightWrites.get(key);
  if (pending) return pending;

  const request = sendRequest(path, { method, body, headers, signal });
  inFlightWrites.set(key, request);
  request.catch(() => {}).finally(() => inFlightWrites.delete(key));
  return request;
}

export const api = {
  get: (path, options) => apiRequest(path, options),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
