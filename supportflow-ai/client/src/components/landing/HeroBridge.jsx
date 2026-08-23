import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';

export default function HeroBridge({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.2 });
  const live = inView && !reducedMotion;

  return (
    <div ref={ref} className="relative h-16 md:h-20 -mt-6 pointer-events-none overflow-hidden" aria-hidden="true">
      <div className="absolute inset-x-0 -top-10 h-16 bg-gradient-to-b from-transparent via-surface-950/70 to-surface-950" />
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
        <defs>
          <linearGradient id="sf-bridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5c7cfa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#5c7cfa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M50 0 C48 14 42 22 50 40" fill="none" stroke="url(#sf-bridge)" strokeWidth="0.45" />
        <path d="M50 0 C52 12 58 24 50 40" fill="none" stroke="url(#sf-bridge)" strokeWidth="0.28" opacity="0.7" />
        {live && !isMobile && (
          <>
            <circle r="0.7" fill="#91a7ff">
              <animateMotion dur="2.4s" repeatCount="indefinite" path="M50 0 C48 14 42 22 50 40" />
            </circle>
            <circle r="0.5" fill="#34d399">
              <animateMotion dur="3.1s" begin="0.8s" repeatCount="indefinite" path="M50 0 C52 12 58 24 50 40" />
            </circle>
          </>
        )}
      </svg>
      <motion.div
        className="absolute left-1/2 -translate-x-1/2 bottom-1 w-24 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent"
        animate={live ? { opacity: [0.25, 0.9, 0.25], scaleX: [0.7, 1, 0.7] } : { opacity: 0.35 }}
        transition={{ duration: 2.6, repeat: live ? Infinity : 0, ease: 'easeInOut' }}
      />
    </div>
  );
}
