import { useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';

export default function RecommendedActionCard({ analysis, onApply, onEscalate }) {
  const action = analysis?.recommendedAction;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sendSuggested, setSendSuggested] = useState(true);

  if (!analysis?.implemented || !action) {
    return (
      <div className="card p-5">
        <h3 className="font-semibold text-white text-sm mb-2">Recommended Action</h3>
        <p className="text-sm text-surface-500">Run AI analysis to generate a recommended action. Nothing is applied automatically.</p>
      </div>
    );
  }

  const handleApply = async () => {
    const normalized = String(action).toUpperCase().replace(/[\s-]+/g, '_');
    if (normalized === 'ESCALATE' || normalized === 'ESCALATE_TO_AGENT') {
      onEscalate?.();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onApply({
        recommendation: action,
        sendSuggestedReply: sendSuggested && (normalized === 'REQUEST_INFO' || normalized === 'REQUEST_INFO'),
      });
    } catch (err) {
      setError(err.message || 'Failed to apply recommendation');
    } finally {
      setBusy(false);
    }
  };

  const isRequestInfo = String(action).toUpperCase().includes('REQUEST_INFO') || action === 'request_info';

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-brand-400" />
        <h3 className="font-semibold text-white text-sm">Recommended Action</h3>
      </div>
      <p className="text-sm text-surface-300">
        AI recommends <span className="font-semibold text-white">{String(action).replace(/_/g, ' ')}</span>. A human agent must approve before anything is applied.
      </p>
      {analysis.resolution && (
        <p className="text-sm text-surface-400">{analysis.resolution}</p>
      )}
      {isRequestInfo && analysis.suggestedResponse && (
        <label className="flex items-start gap-2 text-sm text-surface-400">
          <input type="checkbox" checked={sendSuggested} onChange={(e) => setSendSuggested(e.target.checked)} className="mt-1" />
          Send suggested reply to the customer
        </label>
      )}
      {error && <div className="text-sm text-red-400">{error}</div>}
      <button onClick={handleApply} disabled={busy} className="btn-primary text-sm">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        Apply Recommendation
      </button>
    </div>
  );
}
