import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

export default function CinematicCTA({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const live = inView && !reducedMotion && !isMobile;

  return (
    <section id="cta" className="relative py-12 md:py-16 scroll-mt-20 overflow-hidden" ref={ref}>
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-brand-600/12 rounded-full blur-[80px]" />
      </div>
      <div className="max-w-3xl mx-auto px-6 text-center relative">
        <div className="relative mx-auto mb-6 w-20 h-20">
          {!reducedMotion && (
            <>
              <motion.span
                className="absolute inset-1 rounded-full border border-brand-400/25"
                animate={live ? { rotate: 360 } : {}}
                transition={{ duration: 14, repeat: live ? Infinity : 0, ease: 'linear' }}
              />
              <motion.span
                className="absolute inset-4 rounded-full border border-accent/20"
                animate={live ? { rotate: -360 } : {}}
                transition={{ duration: 9, repeat: live ? Infinity : 0, ease: 'linear' }}
              />
            </>
          )}
          <motion.div
            className="absolute inset-6 rounded-full bg-gradient-to-br from-brand-400 to-accent shadow-glow"
            animate={live ? { scale: [1, 1.08, 1], opacity: [0.85, 1, 0.85] } : { scale: 1 }}
            transition={{ duration: 2.8, repeat: live ? Infinity : 0, ease: 'easeInOut' }}
          />
          {live && [0, 1, 2, 3].map((i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-1/2 w-1 h-1 rounded-full bg-brand-300"
              animate={{
                x: [Math.cos(i) * 34, 0],
                y: [Math.sin(i * 1.7) * 28, 0],
                opacity: [0.2, 0.9, 0],
              }}
              transition={{ duration: 2.2, delay: i * 0.25, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>

        <motion.h2
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.35 }}
          className="text-3xl md:text-4xl font-extrabold text-white tracking-tight"
        >
          Every ticket. Understood.
        </motion.h2>
        <motion.p
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.35, delay: 0.08 }}
          className="mt-3 text-sm md:text-base text-surface-400 max-w-lg mx-auto"
        >
          Investigate with AI. Approve with a human. Resolve with a complete trail.
        </motion.p>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.35, delay: 0.16 }}
          className="mt-6"
        >
          <Link to="/signup" className="btn-primary px-7 py-2.5">
            Get Started
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
