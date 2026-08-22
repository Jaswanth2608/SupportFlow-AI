import { Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-400 mx-auto mb-3" />
        <p className="text-sm text-surface-400">Loading session…</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { user, initialized } = useAuth();

  if (!initialized) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.needsRoleSelection) return <Navigate to="/choose-role" replace />;
  return children;
}

export function RoleGate({ children }) {
  const { user, initialized } = useAuth();
  if (!initialized) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.needsRoleSelection) return <Navigate to="/dashboard" replace />;
  return children;
}
