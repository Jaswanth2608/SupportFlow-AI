import { useState, useEffect } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { ESCALATION_TEAMS } from '../utils/constants';

export default function EscalateDialog({ open, onClose, onConfirm, defaults = {} }) {
  const [team, setTeam] = useState(defaults.team || ESCALATION_TEAMS[5]);
  const [reason, setReason] = useState(defaults.reason || '');
  const [level, setLevel] = useState(defaults.level || 'L1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTeam(defaults.team || ESCALATION_TEAMS[5]);
      setReason(defaults.reason || '');
      setLevel(defaults.level || 'L1');
      setError('');
    }
  }, [open, defaults.team, defaults.reason, defaults.level]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (!reason.trim()) {
      setError('Please enter an escalation reason');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onConfirm({ team, reason: reason.trim(), level });
      onClose();
    } catch (err) {
      setError(err.message || 'Escalation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="card w-full max-w-lg p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <h3 className="font-semibold text-white">Escalate ticket</h3>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost px-2 py-1">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-surface-400">Choose a destination team and confirm. This will set the ticket status to escalated.</p>
        {error && <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div>
          <label className="label">Team</label>
          <select value={team} onChange={(e) => setTeam(e.target.value)} className="input text-sm">
            {ESCALATION_TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="input text-sm">
            <option value="L1">L1</option>
            <option value="L2">L2</option>
            <option value="L3">L3</option>
          </select>
        </div>
        <div>
          <label className="label">Reason</label>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="input text-sm resize-none" placeholder="Why does this need escalation?" />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="button" onClick={handleConfirm} disabled={busy} className="btn-danger">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
            Confirm escalation
          </button>
        </div>
      </div>
    </div>
  );
}
