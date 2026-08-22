import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2, Circle, AlertTriangle } from 'lucide-react';

const STAGES = [
  { key: 'scan', label: 'Reading ticket context' },
  { key: 'signals', label: 'Classifying the issue' },
  { key: 'network', label: 'Searching knowledge' },
  { key: 'cases', label: 'Comparing similar cases' },
  { key: 'decide', label: 'Generating recommendation' },
];

export default function InvestigationSequence({ loading, success, failed, reducedMotion = false }) {
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!loading) return undefined;
    setCursor(0);
    if (reducedMotion) {
      setCursor(STAGES.length - 1);
      return undefined;
    }
    const id = setInterval(() => {
      setCursor((i) => Math.min(i + 1, STAGES.length - 1));
    }, 900);
    return () => clearInterval(id);
  }, [loading, reducedMotion]);

  const completeAll = success && !loading;
  const visual = completeAll ? STAGES.length - 1 : cursor;

  if (failed && !loading) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5" role="alert">
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <p className="text-sm font-medium text-red-300">Investigation could not complete</p>
        </div>
        <p className="text-xs text-surface-400">The ticket was not changed. You can try Analyze again.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-brand-500/25 bg-brand-500/5 p-5 overflow-hidden">
      <p className="text-[11px] uppercase tracking-widest text-brand-400 font-medium mb-4">AI Investigation</p>

      <div className="relative mb-4 rounded-xl border border-white/10 bg-surface-950/70 p-3" style={{ perspective: '800px' }}>
        <p className="text-[10px] uppercase tracking-wider text-surface-500 mb-1">Ticket</p>
        <p className="text-xs text-surface-200 pr-8">Scanning issue context, intent, and conversation…</p>
        {!reducedMotion && loading && (
          <motion.div
            className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-brand-400/20 to-transparent pointer-events-none"
            animate={{ x: ['-40%', '220%'] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {['CATEGORY', 'PRIORITY', 'SENTIMENT'].map((chip, i) => (
          <motion.span
            key={chip}
            className="px-2 py-1 rounded-md text-[10px] font-mono border border-brand-500/25 bg-brand-500/10 text-brand-200"
            animate={reducedMotion || visual < 1 ? { opacity: 0.4, y: 0 } : { opacity: 1, y: [0, -3, 0] }}
            transition={{ delay: i * 0.08, duration: 2.4, repeat: reducedMotion ? 0 : Infinity }}
          >
            {chip}
          </motion.span>
        ))}
      </div>

      <div className="hidden sm:grid grid-cols-3 gap-2 mb-4 text-[10px] text-center text-surface-400">
        <span className={visual >= 2 ? 'text-brand-300' : ''}>Knowledge</span>
        <span className="text-brand-200 font-medium">AI Core</span>
        <span className={visual >= 4 ? 'text-emerald-300' : ''}>Recommendation</span>
        <span className="col-span-3 h-px bg-gradient-to-r from-transparent via-brand-500/40 to-transparent" />
        <span className={visual >= 3 ? 'text-cyan-300' : ''}>History</span>
        <span className="text-surface-600">signals</span>
        <span className={visual >= 4 ? 'text-emerald-300' : ''}>Decision</span>
      </div>

      <ol className="space-y-2.5">
        {STAGES.map((stage, i) => {
          const done = completeAll || i < cursor;
          const active = !completeAll && i === cursor;
          return (
            <li key={stage.key} className="flex items-center gap-2.5 text-sm">
              {done ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : active ? (
                <Loader2 className="w-4 h-4 text-brand-400 animate-spin shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-surface-600 shrink-0" />
              )}
              <span className={done ? 'text-surface-200' : active ? 'text-brand-300' : 'text-surface-500'}>
                {stage.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
