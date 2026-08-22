import { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';

export default function MessageComposer({ onSend, disabled = false, placeholder = 'Write a reply...' }) {
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const content = value.trim();
    if (!content || sending || disabled) return;
    setSending(true);
    setError('');
    try {
      await onSend(content);
      setValue('');
    } catch (err) {
      setError(err.message || 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-surface-800/60 space-y-2">
      {error && (
        <div className="text-xs text-red-400">{error}</div>
      )}
      <div className="flex gap-2">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={disabled || sending}
          rows={3}
          className="input text-sm resize-none flex-1"
          placeholder={disabled ? 'This ticket is closed' : placeholder}
        />
        <button
          type="submit"
          disabled={disabled || sending || !value.trim()}
          className="btn-primary self-end h-10 px-4"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send
        </button>
      </div>
    </form>
  );
}
