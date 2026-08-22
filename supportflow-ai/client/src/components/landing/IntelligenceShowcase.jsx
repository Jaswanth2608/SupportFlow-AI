import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { Ticket, User, BookOpen, GitBranch, Brain, Sparkles } from 'lucide-react';

const SOURCES = [
  { id: 'ticket', label: 'Ticket', icon: Ticket, x: 50, y: 8 },
  { id: 'customer', label: 'Customer Context', icon: User, x: 8, y: 46 },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen, x: 92, y: 46 },
  { id: 'cases', label: 'Similar Cases', icon: GitBranch, x: 50, y: 84 },
];

export default function IntelligenceShowcase({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.32 });
  const [phase, setPhase] = useState(reducedMotion ? 3 : 0);

  useEffect(() => {
    if (reducedMotion || !inView) return undefined;
    const id = setInterval(() => {
      setPhase((p) => (p + 1) % 4);
    }, 1800);
    return () => clearInterval(id);
  }, [reducedMotion, inView]);

  const showSignals = !reducedMotion && inView && phase >= 1;
  const coreOn = reducedMotion || phase >= 2;
  const recOn = reducedMotion || phase >= 3;

  return (
    <section id="intelligence" className="relative py-10 md:py-12 scroll-mt-20" ref={ref}>
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] h-[280px] bg-brand-600/8 rounded-full blur-[90px]" />
      </div>
      <div className="max-w-6xl mx-auto px-6 relative">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-8 items-center">
          <div>
            <p className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-2">AI intelligence</p>
            <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Sources converge. A recommendation emerges.
            </h2>
            <p className="mt-3 text-sm text-surface-400 leading-relaxed">
              Ticket facts, customer context, knowledge, and similar cases feed a single investigation core. Analysis stays visible. The agent still decides.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['AI ANALYSIS', 'RECOMMENDATION'].map((label, i) => (
                <span
                  key={label}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold tracking-wider border ${
                    (i === 0 && coreOn) || (i === 1 && recOn)
                      ? 'border-brand-400/40 bg-brand-500/15 text-brand-200'
                      : 'border-white/10 text-surface-500'
                  }`}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative h-[320px] sm:h-[360px]" style={{ perspective: isMobile ? 'none' : '1100px' }}>
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {SOURCES.map((src) => (
                <motion.path
                  key={src.id}
                  d={`M${src.x} ${src.y} L50 46`}
                  fill="none"
                  stroke="#5c7cfa"
                  strokeWidth="0.35"
                  strokeOpacity="0.5"
                  initial={reducedMotion ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: inView ? 1 : 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.12 }}
                />
              ))}
              {showSignals && SOURCES.map((src, i) => (
                <circle key={`${src.id}-sig`} r="0.7" fill={i % 2 ? '#34d399' : '#91a7ff'}>
                  <animateMotion
                    dur={`${1.4 + i * 0.25}s`}
                    repeatCount="indefinite"
                    path={`M${src.x} ${src.y} L50 46`}
                  />
                </circle>
              ))}
            </svg>

            {SOURCES.map((src, i) => {
              const Icon = src.icon;
              return (
                <motion.div
                  key={src.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${src.x}%`, top: `${src.y}%` }}
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.86 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.32, delay: i * 0.06 }}
                >
                  <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-surface-900/85 px-2 py-1.5 shadow-elevated whitespace-nowrap">
                    <Icon className="w-3 h-3 text-brand-300" />
                    <span className="text-[10px] font-medium text-surface-200">{src.label}</span>
                  </div>
                </motion.div>
              );
            })}

            <motion.div
              className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2"
              animate={coreOn && !reducedMotion ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={{ duration: 1.8, repeat: coreOn && inView && !reducedMotion ? Infinity : 0 }}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-400 via-brand-600 to-accent shadow-glow-lg flex items-center justify-center border border-white/15">
                <Brain className="w-6 h-6 text-white" />
              </div>
            </motion.div>

            <motion.div
              className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[min(100%,280px)]"
              initial={reducedMotion ? false : { opacity: 0, y: 18, rotateX: 12 }}
              animate={recOn ? { opacity: 1, y: 0, rotateX: 0 } : { opacity: 0.35, y: 10 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400">Recommendation</span>
                </div>
                <p className="text-xs text-emerald-100">Verify both charges, then refund the duplicate if confirmed.</p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
