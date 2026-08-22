import { motion } from 'framer-motion';
import { Ticket, Brain, Zap, GitBranch, Cpu } from 'lucide-react';

const PARTICLES = [
  { x: 12, y: 18, s: 2, d: 7 },
  { x: 78, y: 22, s: 1.5, d: 9 },
  { x: 22, y: 70, s: 2, d: 8 },
  { x: 88, y: 64, s: 1.5, d: 6.5 },
  { x: 48, y: 12, s: 1, d: 10 },
  { x: 62, y: 82, s: 2, d: 7.5 },
  { x: 8, y: 48, s: 1.5, d: 11 },
  { x: 92, y: 40, s: 1, d: 8.5 },
];

export default function HeroScene({ reducedMotion = false, mouse = { x: 0.5, y: 0.5 } }) {
  const mx = (mouse.x - 0.5) * 22;
  const my = (mouse.y - 0.5) * 14;
  const tilt = reducedMotion
    ? 'rotateX(10deg) rotateY(-12deg)'
    : `rotateX(${10 + my * 0.18}deg) rotateY(${-12 + mx * 0.22}deg)`;

  return (
    <div
      className="relative mx-auto w-full max-w-[540px] h-[400px] sm:h-[440px] lg:h-[480px]"
      style={{ perspective: '1500px' }}
      aria-hidden="true"
    >
      {!reducedMotion && PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-brand-400/50 pointer-events-none"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s }}
          animate={{ opacity: [0.15, 0.55, 0.15], y: [0, -10, 0] }}
          transition={{ duration: p.d, repeat: Infinity, ease: 'easeInOut', delay: i * 0.2 }}
        />
      ))}

      <div
        className="absolute inset-0 preserve-3d transition-transform duration-200 ease-out"
        style={{ transform: tilt }}
      >
        <div className="absolute left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 w-40 h-40">
          <AiCore reducedMotion={reducedMotion} />
        </div>

        <LayerCard
          className="left-[2%] top-[4%] w-[56%] -rotate-6"
          z={50}
          floatDelay={0}
          enterDelay={0.08}
          reducedMotion={reducedMotion}
        >
          <div className="flex items-center gap-2 mb-2">
            <Ticket className="w-3.5 h-3.5 text-brand-300" />
            <span className="text-[10px] uppercase tracking-wider text-surface-400">Ticket</span>
            <span className="ml-auto text-[10px] text-amber-300">Open</span>
          </div>
          <p className="text-sm font-semibold text-white leading-snug">Charged twice for monthly subscription</p>
        </LayerCard>

        <LayerCard
          className="right-[0%] top-[12%] w-[52%] rotate-5"
          z={90}
          floatDelay={0.5}
          enterDelay={0.14}
          reducedMotion={reducedMotion}
          glow
        >
          <div className="flex items-center gap-2 mb-2">
            <Brain className="w-3.5 h-3.5 text-accent-light" />
            <span className="text-[10px] uppercase tracking-wider text-brand-300">AI Analysis</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <Stat label="Category" value="Billing" />
            <Stat label="Confidence" value="87%" accent />
          </div>
        </LayerCard>

        <LayerCard
          className="left-[6%] bottom-[22%] w-[50%] rotate-2"
          z={70}
          floatDelay={0.9}
          enterDelay={0.2}
          reducedMotion={reducedMotion}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <Zap className="w-3.5 h-3.5 text-emerald-300" />
            <span className="text-[10px] uppercase tracking-wider text-emerald-400">Recommend</span>
          </div>
          <p className="text-xs text-white font-medium">Verify, then refund the duplicate</p>
        </LayerCard>

        <motion.div
          className="absolute left-[18%] right-[8%] bottom-[2%]"
          style={{ transform: 'translateZ(20px)' }}
          initial={reducedMotion ? false : { opacity: 0, y: 48, rotateX: 18 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.55, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="rounded-xl border border-white/10 bg-surface-950/90 backdrop-blur-xl p-3 shadow-elevated">
            <div className="flex items-center gap-2 mb-2">
              <GitBranch className="w-3 h-3 text-cyan-300" />
              <span className="text-[10px] uppercase tracking-wider text-surface-400">Command center</span>
              <span className="ml-auto text-[10px] text-emerald-400">Live</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-brand-400 via-accent to-emerald-400"
                initial={{ x: reducedMotion ? 0 : '-60%' }}
                animate={{ x: reducedMotion ? 0 : ['-60%', '80%'] }}
                transition={{ duration: 2.8, repeat: reducedMotion ? 0 : Infinity, ease: 'easeInOut' }}
                style={{ width: '40%' }}
              />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function AiCore({ reducedMotion }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <div className="absolute inset-0 rounded-full bg-brand-500/20 blur-2xl" />
      {!reducedMotion && (
        <>
          <motion.div
            className="absolute inset-2 rounded-full border border-brand-400/25"
            animate={{ rotate: 360 }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            className="absolute inset-6 rounded-full border border-accent/20"
            animate={{ rotate: -360 }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            className="absolute inset-0 rounded-full border border-brand-300/20"
            animate={{ scale: [1, 1.08, 1], opacity: [0.4, 0.15, 0.4] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}
      <div className="relative z-10 w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-400 via-brand-600 to-accent shadow-glow-lg flex items-center justify-center">
        <Cpu className="w-7 h-7 text-white" />
      </div>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="rounded-lg bg-black/25 border border-white/5 px-2 py-1">
      <p className="text-[9px] uppercase tracking-wider text-surface-500">{label}</p>
      <p className={`font-semibold ${accent ? 'text-brand-300' : 'text-white'}`}>{value}</p>
    </div>
  );
}

function LayerCard({ children, className, z, floatDelay, enterDelay, reducedMotion, glow }) {
  return (
    <motion.div
      className={`absolute ${className}`}
      style={{ transform: `translateZ(${z}px)` }}
      initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, delay: enterDelay, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className={`rounded-2xl border border-white/10 bg-surface-900/88 backdrop-blur-xl p-3.5 shadow-elevated ${glow ? 'shadow-glow' : ''}`}
        animate={reducedMotion ? {} : { y: [0, -7, 0] }}
        transition={{ duration: 5.8, delay: floatDelay, repeat: Infinity, ease: 'easeInOut' }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
