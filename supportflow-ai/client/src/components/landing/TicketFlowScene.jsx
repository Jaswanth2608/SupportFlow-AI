import { motion } from 'framer-motion';
import { Ticket, Brain, Search, Zap } from 'lucide-react';

const TICKETS = [
  { title: 'Duplicate charge', tag: 'Billing', color: 'from-brand-500/40 to-brand-700/20', rotate: -18, x: '-38%', y: '-8%', z: 80, delay: 0 },
  { title: 'Cannot log in', tag: 'Account', color: 'from-accent/40 to-purple-800/20', rotate: 14, x: '36%', y: '-18%', z: 40, delay: 0.15 },
  { title: 'Card declined', tag: 'Payment', color: 'from-cyan-500/30 to-brand-800/20', rotate: -8, x: '-28%', y: '28%', z: 20, delay: 0.3 },
  { title: 'Need a refund', tag: 'Urgent', color: 'from-emerald-500/30 to-surface-900/40', rotate: 10, x: '32%', y: '26%', z: 60, delay: 0.45 },
];

export default function TicketFlowScene({ reducedMotion = false, mouse = { x: 0.5, y: 0.5 } }) {
  const mx = (mouse.x - 0.5) * 24;
  const my = (mouse.y - 0.5) * 16;

  return (
    <div
      className="relative w-full max-w-xl aspect-square mx-auto"
      style={{ perspective: '1400px', perspectiveOrigin: '50% 45%' }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 preserve-3d"
        style={{
          transform: reducedMotion ? undefined : `rotateX(${8 + my * 0.15}deg) rotateY(${mx * 0.2}deg)`,
        }}
      >
        <div className="absolute inset-12 rounded-full border border-brand-500/15" />
        <div className="absolute inset-20 rounded-full border border-white/5" />

        <motion.div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-3xl bg-gradient-to-br from-brand-400 via-brand-600 to-accent shadow-glow-lg flex items-center justify-center z-10"
          animate={reducedMotion ? {} : { y: [0, -8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Brain className="w-10 h-10 text-white" />
          {!reducedMotion && (
            <motion.span
              className="absolute inset-0 rounded-3xl border border-brand-300/40"
              animate={{ scale: [1, 1.35, 1], opacity: [0.5, 0, 0.5] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
        </motion.div>

        {TICKETS.map((card, i) => (
          <motion.div
            key={card.title}
            className="absolute left-1/2 top-1/2 w-40 sm:w-44"
            style={{ transformStyle: 'preserve-3d' }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + card.delay, duration: 0.6 }}
          >
            <motion.div
              className={`rounded-2xl border border-white/10 bg-gradient-to-br ${card.color} backdrop-blur-xl p-3 shadow-elevated`}
              style={{
                transform: `translate(-50%, -50%) translate3d(${card.x}, ${card.y}, ${card.z}px) rotateZ(${card.rotate}deg)`,
              }}
              animate={reducedMotion ? {} : { y: [0, i % 2 === 0 ? -10 : 8, 0] }}
              transition={{ duration: 4 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Ticket className="w-3.5 h-3.5 text-white/80" />
                <span className="text-[10px] uppercase tracking-wider text-white/60">{card.tag}</span>
              </div>
              <p className="text-xs font-semibold text-white leading-snug">{card.title}</p>
              <div className="mt-2 h-1 rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  className="h-full bg-white/70 rounded-full"
                  initial={{ width: '20%' }}
                  animate={reducedMotion ? { width: '72%' } : { width: ['25%', '80%', '60%'] }}
                  transition={{ duration: 3.5 + i, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
            </motion.div>
          </motion.div>
        ))}

        <motion.div
          className="absolute left-1/2 bottom-[18%] -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-900/80 border border-white/10 text-[10px] text-brand-300"
          animate={reducedMotion ? {} : { opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        >
          <Search className="w-3 h-3" />
          Analyzing intent
          <Zap className="w-3 h-3 text-amber-300" />
        </motion.div>
      </div>
    </div>
  );
}
