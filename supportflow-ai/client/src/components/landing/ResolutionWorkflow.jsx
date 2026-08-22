import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

const STAGES = ['Open', 'In Progress', 'Waiting for Customer', 'Resolved', 'Closed'];

export default function ResolutionWorkflow({ reducedMotion }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });

  return (
    <section id="resolution" className="relative py-14 md:py-16 scroll-mt-20" ref={ref}>
      <div className="max-w-6xl mx-auto px-6">
        <header className="mb-8 max-w-2xl">
          <p className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-2">Agent resolution</p>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">A real workflow, not a status dump</h2>
          <p className="mt-2 text-sm md:text-base text-surface-400">
            Agents move tickets through the same path used in the product. Escalation is an alternate lane, not a mystery.
          </p>
        </header>

        <div className="card-glass p-5 md:p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-0">
            {STAGES.map((stage, i) => (
              <div key={stage} className="flex items-center flex-1 min-w-0">
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="flex items-center gap-2 min-w-0"
                >
                  <span className="w-6 h-6 rounded-full bg-brand-500/15 border border-brand-500/30 text-[10px] font-mono text-brand-300 flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-xs md:text-[13px] font-medium text-white truncate">{stage}</span>
                </motion.div>
                {i < STAGES.length - 1 && (
                  <div className="hidden md:block flex-1 mx-3 h-px bg-surface-800 overflow-hidden">
                    <motion.div
                      className="h-full w-1/2 bg-gradient-to-r from-transparent via-brand-400 to-transparent"
                      animate={reducedMotion || !inView ? {} : { x: ['-100%', '200%'] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'linear', delay: i * 0.25 }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-5 pt-5 border-t border-white/5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              Escalation
            </div>
            <p className="text-xs text-surface-400">
              Alternate path at any point: route to a specialist team, keep the original ticket history intact.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
