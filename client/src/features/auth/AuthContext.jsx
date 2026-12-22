import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api } from '../../lib/api.js';
import { AUTH_EVENT, clearToken, getToken, setToken } from '../../lib/token.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (!getToken()) {
        setStatus('anonymous');
        return;
      }

      try {
        const { user: current } = await api.get('/auth/me');
        if (!active) return;
        setUser(current);
        setStatus('authenticated');
      } catch {
        if (!active) return;
        clearToken();
        setUser(null);
        setStatus('anonymous');
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setStatus('anonymous');
    };
    window.addEventListener(AUTH_EVENT, handleUnauthorized);
    return () => window.removeEventListener(AUTH_EVENT, handleUnauthorized);
  }, []);

  const login = useCallback(async (username, password) => {
    const { token, user: current } = await api.post('/auth/login', { username, password });
    setToken(token);
    setUser(current);
    setStatus('authenticated');
    return current;
  }, []);

  const applyUser = useCallback((next) => setUser(next), []);

  const value = useMemo(
    () => ({ user, status, login, logout, applyUser }),
    [user, status, login, logout, applyUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
