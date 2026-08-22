import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { Brain, Check, Search, GitBranch, UserCheck, Sparkles } from 'lucide-react';

const INVESTIGATE = [
  'Reading ticket',
  'Checking knowledge',
  'Finding similar cases',
  'Confidence increasing',
];

const STATUSES = [
  { key: 'open', label: 'Open', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/20' },
  { key: 'in_progress', label: 'In Progress', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  { key: 'resolved', label: 'Resolved', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
];

export default function ProductShowcase({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.35 });
  const [tick, setTick] = useState(reducedMotion ? 24 : 0);

  useEffect(() => {
    if (reducedMotion || !inView) return undefined;
    const id = setInterval(() => {
      setTick((t) => (t + 1) % 26);
    }, 420);
    return () => clearInterval(id);
  }, [reducedMotion, inView]);

  const stage = reducedMotion ? 4 : Math.min(4, Math.floor(tick / 5));
  const invStep = stage === 1 ? Math.min(3, tick - 5) : stage > 1 ? 3 : -1;
  const confidence = reducedMotion ? 87 : stage === 0 ? 0 : Math.min(87, 38 + invStep * 16 + (stage > 1 ? 1 : 0));
  const status = stage >= 4 ? STATUSES[2] : stage >= 3 ? STATUSES[1] : STATUSES[0];
  const showRec = reducedMotion || stage >= 2;
  const showApprove = reducedMotion || stage >= 3;
  const showResolved = reducedMotion || stage >= 4;

  return (
    <section id="product" className="relative py-10 md:py-12 scroll-mt-20" ref={ref}>
      <div className="max-w-6xl mx-auto px-6">
        <header className="mb-6 max-w-2xl">
          <p className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-2">Product in action</p>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">A real ticket journey, in the real UI</h2>
          <p className="mt-2 text-sm text-surface-400">
            AI investigates and recommends. The agent approves the lifecycle action.
          </p>
        </header>

        <motion.div
          initial={reducedMotion || isMobile ? false : { opacity: 0, rotateX: 12, rotateY: -8, y: 24 }}
          whileInView={{ opacity: 1, rotateX: 0, rotateY: 0, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-white/10 bg-surface-900/80 shadow-elevated overflow-hidden"
          style={{ transformStyle: 'preserve-3d', perspective: 1200 }}
        >
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5 bg-black/25">
            <span className="w-2 h-2 rounded-full bg-surface-600" />
            <span className="w-2 h-2 rounded-full bg-surface-600" />
            <span className="w-2 h-2 rounded-full bg-surface-600" />
            <span className="ml-2 text-[11px] text-surface-500 font-mono">agent · SF-4821</span>
            <span className={`ml-auto inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border ${status.cls}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {status.label}
            </span>
          </div>

          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-0">
            <div className="p-4 border-b lg:border-b-0 lg:border-r border-white/5 space-y-3">
              <motion.div
                animate={stage === 0 && !reducedMotion ? { y: [8, 0], opacity: [0.5, 1] } : { y: 0, opacity: 1 }}
                transition={{ duration: 0.4 }}
                className="rounded-xl border border-white/8 bg-surface-950/60 p-3"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] uppercase tracking-wider text-surface-500">Customer ticket</span>
                  <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded border border-orange-500/25 text-orange-300">High</span>
                </div>
                <p className="text-sm font-semibold text-white">Charged twice for monthly subscription</p>
                <p className="mt-1 text-[12px] text-surface-400 leading-relaxed">
                  I was billed on the 1st and again on the 3rd. Please refund the duplicate charge.
                </p>
              </motion.div>

              <div className="rounded-xl border border-white/8 bg-surface-950/40 p-3">
                <p className="text-[10px] uppercase tracking-wider text-surface-500 mb-2">Conversation</p>
                <p className="text-[12px] text-surface-300">Customer · Duplicate invoice on Visa ending 4412</p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['OPEN', 'IN PROGRESS', 'RESOLVED'].map((label, i) => {
                  const lit = (i === 0 && stage < 3) || (i === 1 && stage === 3) || (i === 2 && stage >= 4);
                  return (
                    <span
                      key={label}
                      className={`text-[10px] font-mono px-2 py-1 rounded-md border ${
                        lit ? 'border-brand-400/40 text-white bg-brand-500/15' : 'border-white/8 text-surface-600'
                      }`}
                    >
                      {label}
                      {i === 2 && showResolved ? ' ✓' : ''}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="p-4 space-y-3 relative overflow-hidden">
              {!reducedMotion && stage === 1 && inView && (
                <motion.div
                  className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-brand-400/10 to-transparent pointer-events-none"
                  animate={{ x: ['-40%', '280%'] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                />
              )}

              <div className={`rounded-xl border p-3 ${stage >= 1 ? 'border-brand-500/30 bg-brand-500/8' : 'border-white/8 bg-surface-950/40'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Brain className="w-4 h-4 text-brand-400" />
                  <span className="text-xs font-semibold text-white">AI Investigation</span>
                  <span className="ml-auto text-sm font-bold tabular-nums text-white">{confidence}%</span>
                </div>
                <div className="space-y-1.5">
                  {INVESTIGATE.map((label, i) => {
                    const on = invStep >= i;
                    return (
                      <div key={label} className="flex items-center gap-2 text-[11px]">
                        <span className={`w-1.5 h-1.5 rounded-full ${on ? 'bg-brand-400' : 'bg-surface-700'}`} />
                        <span className={on ? 'text-surface-200' : 'text-surface-600'}>{label}</span>
                        {on && i === 1 && <Search className="w-3 h-3 text-brand-300 ml-auto" />}
                        {on && i === 2 && <GitBranch className="w-3 h-3 text-cyan-300 ml-auto" />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <motion.div
                animate={showRec ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0.35, y: 10, scale: 0.98 }}
                className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 p-3"
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400">Recommendation</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] mb-2">
                  <Meta k="Category" v="Billing" />
                  <Meta k="Priority" v="High" />
                  <Meta k="Confidence" v={`${confidence}%`} />
                </div>
                <p className="text-xs text-emerald-100">Verify, then refund the duplicate charge.</p>
              </motion.div>

              <motion.div
                animate={showApprove ? { opacity: 1, y: 0 } : { opacity: 0.3, y: 8 }}
                className="rounded-xl border border-white/10 bg-surface-950/50 p-3 flex items-center gap-2"
              >
                <UserCheck className="w-4 h-4 text-brand-300" />
                <div className="min-w-0">
                  <p className="text-[11px] text-surface-400">Human approval</p>
                  <p className="text-xs text-white">Agent applies the recommended action</p>
                </div>
                <span className={`ml-auto text-[10px] px-2 py-1 rounded-md border ${
                  showApprove ? 'border-brand-400/40 text-brand-200' : 'border-white/10 text-surface-600'
                }`}>
                  Apply
                </span>
              </motion.div>

              {showResolved && (
                <motion.div
                  initial={reducedMotion ? false : { scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-2 text-emerald-300 text-xs font-medium"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                  OPEN → IN PROGRESS → RESOLVED
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Meta({ k, v }) {
  return (
    <div className="rounded-md bg-black/25 border border-white/5 px-2 py-1">
      <p className="text-[9px] uppercase text-surface-500">{k}</p>
      <p className="text-white font-medium">{v}</p>
    </div>
  );
}
