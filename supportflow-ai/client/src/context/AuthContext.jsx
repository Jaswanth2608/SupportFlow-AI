import { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'supportflow_user';

function loadUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveUser(u) {
  try {
    if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* ignore */ }
}

/**
 * Auth provider — persists user to localStorage.
 * Provides user state and auth methods to the entire app.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadUser());
  const [loading, setLoading] = useState(false);

  const signIn = useCallback(async (email, password) => {
    setLoading(true);
    const u = {
      id: 'demo-user-id',
      email,
      name: email.split('@')[0],
      role: 'customer',
    };
    saveUser(u);
    setUser(u);
    setLoading(false);
  }, []);

  const signUp = useCallback(async (email, password, metadata = {}) => {
    setLoading(true);
    const u = {
      id: 'demo-user-id',
      email,
      name: metadata.name || email.split('@')[0],
      role: metadata.role || 'customer',
    };
    saveUser(u);
    setUser(u);
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    saveUser(null);
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    console.log('Password reset requested for:', email);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
