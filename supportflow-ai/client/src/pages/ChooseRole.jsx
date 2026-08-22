import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Headset, User, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ChooseRole() {
  const { user, completeRoleSelection } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('customer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleContinue = async () => {
    setError('');
    setLoading(true);
    try {
      await completeRoleSelection(role);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not save your role');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center p-6 relative overflow-x-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-brand-600/8 rounded-full blur-[120px]" />
        <div className="absolute inset-0 bg-grid opacity-30" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-accent flex items-center justify-center shadow-glow">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-white text-lg">SupportFlow AI</span>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Choose how you will use SupportFlow</h1>
          <p className="text-surface-400 text-sm">
            {user?.email ? `Signed in as ${user.email}. ` : ''}This is only needed the first time you sign in with Google.
          </p>
        </div>

        <div className="card-glass p-8 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400">{error}</div>
          )}
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`w-full text-left p-4 rounded-xl border transition-colors ${
              role === 'customer' ? 'border-brand-500/40 bg-brand-500/10' : 'border-surface-700/50 bg-surface-900/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-brand-400" />
              <div>
                <p className="text-sm font-medium text-white">Customer</p>
                <p className="text-xs text-surface-500">Create tickets and talk with support</p>
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setRole('agent')}
            className={`w-full text-left p-4 rounded-xl border transition-colors ${
              role === 'agent' ? 'border-brand-500/40 bg-brand-500/10' : 'border-surface-700/50 bg-surface-900/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <Headset className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="text-sm font-medium text-white">Support Agent</p>
                <p className="text-xs text-surface-500">Handle the queue, AI analysis, and resolution</p>
              </div>
            </div>
          </button>
          <button type="button" disabled={loading} onClick={handleContinue} className="btn-primary w-full py-3">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Continue <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
