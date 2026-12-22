const TOKEN_KEY = 'bea-stok.token';

// Dispatched when the API rejects the session so the auth layer can sign out.
export const AUTH_EVENT = 'bea-stok:auth';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}
