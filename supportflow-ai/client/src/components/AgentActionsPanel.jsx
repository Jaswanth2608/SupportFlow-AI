import { useState } from 'react';
import { Play, HelpCircle, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';

export default function AgentActionsPanel({
  status,
  onStart,
  onRequestInfo,
  onResolve,
  onClose,
  onEscalate,
  canAct = true,
  unassigned = false,
}) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const closed = status === 'closed';

  const run = async (key, fn) => {
    setBusy(key);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message || 'Action failed');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="card p-5 space-y-4">
      <h3 className="font-semibold text-white text-sm">Agent Actions</h3>
      {error && <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-sm text-red-300">{error}</div>}

      {unassigned && (
        <button
          disabled={closed || busy}
          onClick={() => run('start', onStart)}
          className="btn-primary text-sm w-full justify-center"
        >
          {busy === 'start' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Start Working
        </button>
      )}

      {!canAct && !unassigned && (
        <p className="text-sm text-surface-500">Only the assigned agent can change this ticket’s workflow.</p>
      )}

      {canAct && (
      <>
      <div className="grid sm:grid-cols-2 gap-2">
        <button
          disabled={closed || busy}
          onClick={() => run('escalate', onEscalate)}
          className="btn-secondary justify-start text-sm"
        >
          <AlertTriangle className="w-4 h-4 text-red-400" />
          Escalate Ticket
        </button>
      </div>

      <div className="space-y-2">
        <label className="label">Request information</label>
        <textarea
          value={infoMessage}
          onChange={(e) => setInfoMessage(e.target.value)}
          disabled={closed}
          rows={2}
          className="input text-sm resize-none"
          placeholder="Ask the customer for more details..."
        />
        <button
          disabled={closed || busy}
          onClick={() => run('info', () => onRequestInfo(infoMessage))}
          className="btn-secondary text-sm"
        >
          {busy === 'info' ? <Loader2 className="w-4 h-4 animate-spin" /> : <HelpCircle className="w-4 h-4 text-violet-400" />}
          Request Information
        </button>
      </div>

      <div className="space-y-2">
        <label className="label">Resolution note</label>
        <textarea
          value={resolutionNote}
          onChange={(e) => setResolutionNote(e.target.value)}
          disabled={closed}
          rows={2}
          className="input text-sm resize-none"
          placeholder="How was this ticket resolved?"
        />
        <div className="flex flex-wrap gap-2">
          <button
            disabled={closed || busy || !resolutionNote.trim()}
            onClick={() => run('resolve', () => onResolve(resolutionNote.trim()))}
            className="btn-primary text-sm"
          >
            {busy === 'resolve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Resolve Ticket
          </button>
          <button
            disabled={closed || busy || status !== 'resolved'}
            onClick={() => run('close', onClose)}
            className="btn-ghost text-sm"
          >
            {busy === 'close' ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
            Close Ticket
          </button>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
