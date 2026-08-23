import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, persistSessionToken } from '../services/api';
import { requestGoogleSignIn } from '../lib/googleIdentity';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.auth.me();
        if (!cancelled) setUser(data.user || null);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setInitialized(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const signIn = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const data = await api.auth.login({ email, password });
      if (data.token) persistSessionToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const signUp = useCallback(async (email, password, metadata = {}) => {
    setLoading(true);
    try {
      const data = await api.auth.signup({
        email,
        password,
        name: metadata.name,
        role: metadata.role,
      });
      if (data.token) persistSessionToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async ({ intendedRole } = {}) => {
    const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      throw new Error('Google sign-in is not configured. Add VITE_GOOGLE_CLIENT_ID.');
    }
    const googleAuth = await requestGoogleSignIn(clientId);
    const data = await api.auth.google({
      idToken: googleAuth.idToken,
      accessToken: googleAuth.accessToken,
      role: intendedRole || undefined,
    });
    if (data.token) persistSessionToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const completeRoleSelection = useCallback(async (role) => {
    const data = await api.auth.updateMe({ role });
    if (data.token) persistSessionToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch (err) {
      console.error('Logout failed:', err);
    } finally {
      persistSessionToken(null);
      setUser(null);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const resetPassword = useCallback(async (email) => {
    console.log('Password reset requested for:', email);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    initialized,
    signIn,
    signUp,
    signOut,
    signInWithGoogle,
    completeRoleSelection,
    resetPassword,
  }), [user, loading, initialized, signIn, signUp, signOut, signInWithGoogle, completeRoleSelection, resetPassword]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
