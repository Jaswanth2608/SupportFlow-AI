import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, persistSessionToken, getSessionToken } from '../services/api';
import { requestGoogleSignIn } from '../lib/googleIdentity';

async function establishSession(data) {
  if (!data?.token || !data?.user) {
    persistSessionToken(null);
    throw new Error('Sign-in did not return a session token. Please try again.');
  }
  persistSessionToken(data.token);
  if (!getSessionToken()) {
    persistSessionToken(null);
    throw new Error('Could not save your session in this browser. Allow site data and try again.');
  }
  const me = await api.auth.me();
  if (!me?.user) {
    persistSessionToken(null);
    throw new Error('Session could not be verified. Please sign in again.');
  }
  return me.user;
}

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
        if (!cancelled) {
          if (!data.user) persistSessionToken(null);
          setUser(data.user || null);
        }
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
      const user = await establishSession(data);
      setUser(user);
      return user;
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
      const user = await establishSession(data);
      setUser(user);
      return user;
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
    const user = await establishSession(data);
    setUser(user);
    return user;
  }, []);

  const completeRoleSelection = useCallback(async (role) => {
    const data = await api.auth.updateMe({ role });
    const user = await establishSession(data);
    setUser(user);
    return user;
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
