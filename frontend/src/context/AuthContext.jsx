import { createContext, useContext, useEffect, useState } from 'react';
import api, { isStaticDemoMode } from '../api/client';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      if (isStaticDemoMode()) {
        const { data } = await api.get('/auth/me');
        setUser(data.user);
        return;
      }
      try {
        const res = await api.get('/auth/session');
        if (res?.data && ('authenticated' in res.data || 'user' in res.data)) {
          setUser(res.data.authenticated === false ? null : (res.data.user || null));
          return;
        }
      } catch {
        // Fallback to /auth/me if /auth/session is mocked or unavailable
      }
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
