import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, Info, Ticket, UserCheck, CircleCheck, RefreshCcw } from 'lucide-react';
import { api } from '../services/api';
import { timeAgo } from '../utils/helpers';

const POLL_MS = 45000;

const TYPE_ICON = {
  ticket_created: Ticket,
  agent_started: UserCheck,
  status_changed: RefreshCcw,
  info_requested: Info,
  ticket_resolved: CircleCheck,
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [attention, setAttention] = useState(false);
  const prevUnread = useRef(0);

  const load = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const data = await api.notifications.list({ limit: 30 });
      const nextUnread = data.unreadCount || 0;
      if (nextUnread > prevUnread.current) setAttention(true);
      prevUnread.current = nextUnread;
      setItems(data.notifications || []);
      setUnread(nextUnread);
    } catch {
      // keep last known list
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(load, POLL_MS);
    const onVis = () => {
      if (!document.hidden) load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  useEffect(() => {
    if (!attention) return undefined;
    const t = window.setTimeout(() => setAttention(false), 1800);
    return () => window.clearTimeout(t);
  }, [attention]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const onItem = async (note) => {
    if (!note.read) {
      try {
        await api.notifications.markRead(note.id);
        setItems((list) => list.map((n) => (n.id === note.id ? { ...n, read: true } : n)));
        setUnread((c) => Math.max(0, c - 1));
      } catch {
        // still navigate
      }
    }
    setOpen(false);
    if (note.ticket_id) navigate(`/tickets/${note.ticket_id}`);
  };

  const markAll = async () => {
    await api.notifications.markAllRead();
    setItems((list) => list.map((n) => ({ ...n, read: true })));
    setUnread(0);
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl text-surface-400 hover:text-white hover:bg-white/5 transition-colors"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <motion.span
          animate={!reducedMotion && attention ? { rotate: [0, -14, 12, -8, 0] } : { rotate: 0 }}
          transition={{ duration: 0.55 }}
          className="block"
        >
          <Bell className="w-4.5 h-4 w-4" />
        </motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-500 text-[10px] font-bold text-white flex items-center justify-center"
            >
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-full mt-2 z-50 flex max-h-[min(24rem,calc(100dvh-5.5rem))] w-[min(calc(100vw-2rem),360px)] origin-top-right flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-900/95 shadow-elevated backdrop-blur-xl"
          >
            <div className="flex shrink-0 items-center justify-between px-4 py-3 border-b border-white/5">
              <p className="text-sm font-semibold text-white">Notifications</p>
              {unread > 0 && (
                <button type="button" onClick={markAll} className="text-[11px] text-brand-300 hover:text-brand-200 inline-flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all as read
                </button>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {items.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-sm font-medium text-white mb-1">You're all caught up</p>
                  <p className="text-xs text-surface-500">We'll notify you when something needs your attention.</p>
                </div>
              ) : (
                items.map((note, i) => {
                  const Icon = TYPE_ICON[note.type] || Bell;
                  return (
                    <motion.button
                      key={note.id}
                      type="button"
                      onClick={() => onItem(note)}
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 8) * 0.03 }}
                      className={`w-full text-left px-4 py-3 flex gap-3 border-b border-white/5 hover:bg-white/5 transition-colors ${
                        note.read ? '' : 'bg-brand-500/8'
                      }`}
                    >
                      <span className={`mt-0.5 w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        note.read ? 'border-white/10 text-surface-500' : 'border-brand-500/30 text-brand-300 bg-brand-500/10'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm text-white font-medium leading-snug">{note.title}</span>
                        <span className="block text-xs text-surface-400 mt-0.5 leading-relaxed">{note.message}</span>
                        <span className="block text-[10px] text-surface-600 mt-1">{timeAgo(note.created_at)}</span>
                      </span>
                    </motion.button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
