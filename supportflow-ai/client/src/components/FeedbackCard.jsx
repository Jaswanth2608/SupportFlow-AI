import { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Star } from 'lucide-react';
import { api } from '../services/api';

export default function FeedbackCard({ ticketId, existing, onSubmitted }) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(Boolean(existing));

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
        <p className="text-sm font-semibold text-white mb-1">Thank you for your feedback! ⭐</p>
        <p className="text-xs text-surface-400">Your feedback helps us improve SupportFlow.</p>
        {existing?.rating && (
          <p className="text-xs text-brand-300 mt-2">You rated this {existing.rating} of 5.</p>
        )}
      </motion.div>
    );
  }

  const submit = async () => {
    if (rating < 1) {
      setError('Please select a star rating.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api.tickets.submitFeedback(ticketId, { rating, comment });
      setDone(true);
      onSubmitted?.(result);
    } catch (err) {
      setError(err.message || 'Could not submit feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-white">How was your support experience?</h3>
        <p className="text-xs text-surface-500 mt-1">Tap a star to rate your experience.</p>
      </div>
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => {
          const active = (hover || rating) >= star;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={rating === star}
              onMouseEnter={() => setHover(star)}
              onMouseLeave={() => setHover(0)}
              onFocus={() => setHover(star)}
              onBlur={() => setHover(0)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setRating(Math.min(5, (rating || star) + 1));
                }
                if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  setRating(Math.max(1, (rating || star) - 1));
                }
              }}
              onClick={() => setRating(star)}
              className="p-1 rounded-md hover:scale-110 motion-safe:transition-transform"
            >
              <Star className={`w-6 h-6 ${active ? 'fill-amber-400 text-amber-400' : 'text-surface-600'}`} />
            </button>
          );
        })}
      </div>
      <div>
        <label className="label">Optional feedback</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          className="input text-sm resize-none"
          placeholder="Tell us what went well or what we can improve..."
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button type="button" disabled={busy} onClick={submit} className="btn-primary text-sm">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Star className="w-4 h-4" />}
        Submit Feedback
      </button>
    </motion.div>
  );
}
