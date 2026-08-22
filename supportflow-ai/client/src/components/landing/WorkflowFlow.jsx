import { useEffect, useState, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Ticket, Brain, BookOpen, GitBranch, Sparkles, UserCheck, Check } from 'lucide-react';

const STEPS = [
  { icon: Ticket, title: 'New Ticket', body: 'Issue lands with context.', color: '#91a7ff' },
  { icon: Brain, title: 'AI Investigation', body: 'Intent and urgency scored.', color: '#748ffc' },
  { icon: BookOpen, title: 'Knowledge', body: 'Policy articles surface.', color: '#a78bfa' },
  { icon: GitBranch, title: 'Similar Cases', body: 'Past resolutions match.', color: '#67e8f9' },
  { icon: Sparkles, title: 'Recommendation', body: 'Next action is proposed.', color: '#86efac' },
  { icon: UserCheck, title: 'Agent Resolution', body: 'Human closes the loop.', color: '#34d399' },
];

export default function WorkflowFlow({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.28 });
  const [active, setActive] = useState(reducedMotion ? STEPS.length - 1 : 0);

  useEffect(() => {
    if (reducedMotion || !inView) return undefined;
    const id = setInterval(() => {
      setActive((i) => (i + 1) % STEPS.length);
    }, 1500);
    return () => clearInterval(id);
  }, [reducedMotion, inView]);

  return (
    <section id="workflow" className="relative py-10 md:py-12 scroll-mt-20" ref={ref}>
      <div className="max-w-6xl mx-auto px-6">
        <header className="mb-7 max-w-2xl">
          <p className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-2">How SupportFlow works</p>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">A ticket moving through the system</h2>
          <p className="mt-2 text-sm text-surface-400">
            Watch a live signal travel from intake to a human-approved resolution.
          </p>
        </header>

        <div className="relative">
          {!isMobile && (
            <div className="absolute top-[34px] left-[7%] right-[7%] h-px bg-white/10 pointer-events-none overflow-hidden hidden md:block">
              {inView && !reducedMotion && (
                <motion.span
                  className="absolute top-0 h-full w-20 bg-gradient-to-r from-transparent via-brand-300 to-transparent"
                  animate={{ left: `${Math.max(0, (active / (STEPS.length - 1)) * 100 - 8)}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                />
              )}
            </div>
          )}
          <div className={`${isMobile ? 'flex flex-col' : 'grid grid-cols-6'} gap-0`}>
            {STEPS.map((step, i) => {
              const done = i < active || (reducedMotion && i <= active);
              const on = i === active;
              return (
                <div key={step.title} className={`relative ${isMobile ? 'pl-10 pb-6 last:pb-0' : 'px-1.5'}`}>
                  {isMobile && i < STEPS.length - 1 && (
                    <div className="absolute left-[15px] top-10 bottom-0 w-px bg-white/10 overflow-hidden">
                      {on && !reducedMotion && (
                        <motion.span
                          className="absolute left-0 w-full h-8 bg-gradient-to-b from-transparent via-brand-400 to-transparent"
                          animate={{ y: ['-100%', '180%'] }}
                          transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
                        />
                      )}
                    </div>
                  )}

                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 16, rotateX: 10 }}
                    whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.35, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                    className={`relative rounded-xl border p-3 transition-all duration-400 ${
                      on
                        ? 'border-brand-400/50 bg-brand-500/10 shadow-glow -translate-y-0.5'
                        : done
                          ? 'border-emerald-500/20 bg-emerald-500/5'
                          : 'border-white/8 bg-surface-900/50'
                    }`}
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {!isMobile && i < STEPS.length - 1 && (
                      <div className="absolute top-7 -right-1.5 w-3 h-px bg-white/10 z-0 overflow-hidden">
                        {on && !reducedMotion && (
                          <motion.span
                            className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-brand-300 to-transparent"
                            animate={{ x: ['-120%', '160%'] }}
                            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                          />
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                          on ? 'bg-brand-500/30 border-brand-400/50' : done ? 'bg-emerald-500/15 border-emerald-400/30' : 'bg-white/5 border-white/10'
                        }`}
                      >
                        {done && !on ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <step.icon className="w-3.5 h-3.5" style={{ color: on ? step.color : '#748ffc' }} />
                        )}
                      </span>
                      <span className="text-[10px] font-mono text-surface-500">0{i + 1}</span>
                    </div>
                    <h3 className={`text-sm font-semibold ${on ? 'text-white' : 'text-surface-200'}`}>{step.title}</h3>
                    <p className="text-[11px] text-surface-400 leading-relaxed mt-0.5">{step.body}</p>
                  </motion.div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] text-surface-500">
            <span>{reducedMotion ? 'Workflow complete' : `Processing ${STEPS[active].title}`}</span>
            <span className={active === STEPS.length - 1 ? 'text-emerald-400' : 'text-brand-300'}>
              {active === STEPS.length - 1 ? 'Resolved' : 'Live signal'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
