import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, clearStoredAuth, TOKEN_KEY, USER_KEY } from '../api/client';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const persistAuth = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken);
    }
    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    }
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (!currentToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const data = await api.get('/api/auth/me', { skipAuthRedirect: true });
      const nextUser = data?.user || data;
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
      setToken(currentToken);
      return nextUser;
    } catch {
      clearStoredAuth();
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('tw:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('tw:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post('/api/auth/login', { email, password });
      persistAuth(data.token, data.user);
      return data.user;
    },
    [persistAuth]
  );

  const register = useCallback(
    async (name, email, password, confirmPassword) => {
      const data = await api.post('/api/auth/register', {
        name,
        email,
        password,
        ...(confirmPassword !== undefined ? { confirmPassword } : {}),
      });
      persistAuth(data.token, data.user);
      return data.user;
    },
    [persistAuth]
  );

  const updateUser = useCallback((nextUser) => {
    if (!nextUser) return;
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const toggleSavedTour = useCallback(
    async (tourId) => {
      const data = await api.patch(`/api/auth/saved/${tourId}`);
      const savedTours = Array.isArray(data?.savedTours) ? data.savedTours : [];
      setUser((prev) => {
        if (!prev) return prev;
        const nextUser = { ...prev, savedTours };
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
        return nextUser;
      });
      return savedTours;
    },
    []
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateUser,
      toggleSavedTour,
    }),
    [
      user,
      token,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateUser,
      toggleSavedTour,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
