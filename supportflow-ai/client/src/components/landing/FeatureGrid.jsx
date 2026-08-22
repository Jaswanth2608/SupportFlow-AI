import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { Brain, BookOpen, GitBranch, UserCheck, GitMerge, Sparkles } from 'lucide-react';

export default function FeatureGrid({ reducedMotion = false, isMobile = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.2 });

  return (
    <section id="features" className="relative py-10 md:py-12 scroll-mt-20" ref={ref}>
      <div className="max-w-6xl mx-auto px-6">
        <header className="mb-6">
          <p className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-2">Capabilities</p>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Each capability, demonstrated</h2>
        </header>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" style={{ perspective: isMobile ? 'none' : '1000px' }}>
          <DemoCard delay={0} reducedMotion={reducedMotion} isMobile={isMobile} title="AI Investigation" icon={Brain} body="Scan the issue, classify, and raise confidence.">
            <InvestigateDemo live={inView && !reducedMotion} />
          </DemoCard>
          <DemoCard delay={0.05} reducedMotion={reducedMotion} isMobile={isMobile} title="Knowledge Context" icon={BookOpen} body="Policy articles move into the investigation.">
            <KnowledgeDemo live={inView && !reducedMotion} />
          </DemoCard>
          <DemoCard delay={0.1} reducedMotion={reducedMotion} isMobile={isMobile} title="Similar Cases" icon={GitBranch} body="Related tickets connect to this one.">
            <CasesDemo live={inView && !reducedMotion} />
          </DemoCard>
          <DemoCard delay={0.08} reducedMotion={reducedMotion} isMobile={isMobile} title="Human Approval" icon={UserCheck} body="AI recommends. The agent applies.">
            <ApprovalDemo live={inView && !reducedMotion} />
          </DemoCard>
          <DemoCard delay={0.12} reducedMotion={reducedMotion} isMobile={isMobile} title="Resolution Workflow" icon={GitMerge} body="Status moves only after a human action.">
            <StatusDemo live={inView && !reducedMotion} />
          </DemoCard>
          <DemoCard delay={0.06} reducedMotion={reducedMotion} isMobile={isMobile} title="Explainable Output" icon={Sparkles} body="Category, priority, and rationale stay visible.">
            <ExplainDemo live={inView && !reducedMotion} />
          </DemoCard>
        </div>
      </div>
    </section>
  );
}

function DemoCard({ title, body, icon: Icon, children, delay, reducedMotion, isMobile }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 18, rotateX: 8, z: -24 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, z: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.38, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={reducedMotion || isMobile ? undefined : { y: -4 }}
      className="card p-4 hover:border-brand-500/25 hover:shadow-glow transition-shadow duration-300"
    >
      <Icon className="w-4 h-4 text-brand-400 mb-2" />
      <h3 className="text-sm font-semibold text-white mb-1">{title}</h3>
      <p className="text-xs text-surface-400 leading-relaxed mb-3">{body}</p>
      <div className="rounded-lg border border-white/8 bg-surface-950/60 p-2.5 min-h-[76px] overflow-hidden">
        {children}
      </div>
    </motion.div>
  );
}

function InvestigateDemo({ live }) {
  const [n, setN] = useState(52);
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => setN((v) => (v >= 91 ? 48 : v + 3)), 180);
    return () => clearInterval(id);
  }, [live]);
  return (
    <div className="relative">
      {live && (
        <motion.div
          className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-brand-400/25 to-transparent"
          animate={{ x: ['-50%', '220%'] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
        />
      )}
      <p className="text-[10px] text-surface-400 relative">Reading · Classifying · Matching</p>
      <p className="text-sm font-bold text-white tabular-nums relative mt-1">{n}%</p>
    </div>
  );
}

function KnowledgeDemo({ live }) {
  const docs = ['Refund policy', 'Duplicate billing', 'Visa chargeback'];
  return (
    <div className="flex gap-1.5">
      {docs.map((d, i) => (
        <motion.div
          key={d}
          className="flex-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-2 text-center text-[9px] text-surface-300"
          animate={live ? { y: [0, -5, 0] } : { y: 0 }}
          transition={{ duration: 2.2 + i * 0.35, repeat: live ? Infinity : 0, ease: 'easeInOut' }}
        >
          {d}
        </motion.div>
      ))}
    </div>
  );
}

function CasesDemo({ live }) {
  return (
    <div className="relative h-[52px]">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 120 52">
        <path d="M20 26 L60 26 L100 12" stroke="#5c7cfa" strokeWidth="1" fill="none" opacity="0.4" />
        <path d="M60 26 L100 40" stroke="#22b8cf" strokeWidth="1" fill="none" opacity="0.4" />
        {live && (
          <circle r="2" fill="#91a7ff">
            <animateMotion dur="2s" repeatCount="indefinite" path="M20 26 L60 26" />
          </circle>
        )}
      </svg>
      <span className="absolute left-1 top-4 text-[9px] text-white">This</span>
      <span className="absolute right-1 top-0 text-[9px] text-surface-400">SF-1102</span>
      <span className="absolute right-1 bottom-0 text-[9px] text-surface-400">SF-0884</span>
    </div>
  );
}

function ApprovalDemo({ live }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => setOn((v) => !v), 1600);
    return () => clearInterval(id);
  }, [live]);
  return (
    <div className="text-[10px] space-y-1 text-center">
      <p className="text-brand-300">AI Recommendation</p>
      <p className="text-surface-600">↓</p>
      <p className="text-surface-300">Agent reviews</p>
      <p className={`font-semibold ${on ? 'text-emerald-300' : 'text-surface-500'}`}>Apply Recommendation</p>
    </div>
  );
}

function StatusDemo({ live }) {
  const steps = ['OPEN', 'IN PROGRESS', 'WAITING', 'RESOLVED'];
  const [i, setI] = useState(3);
  useEffect(() => {
    if (!live) {
      setI(3);
      return undefined;
    }
    setI(0);
    const id = setInterval(() => setI((n) => (n + 1) % steps.length), 1200);
    return () => clearInterval(id);
  }, [live, steps.length]);
  return (
    <div className="flex flex-wrap gap-1">
      {steps.map((s, idx) => (
        <span
          key={s}
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
            idx === i ? 'border-emerald-400/40 text-emerald-200 bg-emerald-500/10' : 'border-white/8 text-surface-600'
          }`}
        >
          {s}
        </span>
      ))}
    </div>
  );
}

function ExplainDemo({ live }) {
  return (
    <div className="grid grid-cols-3 gap-1 text-[9px]">
      {['Billing', 'High', '87%'].map((v, i) => (
        <motion.div
          key={v}
          className="rounded-md border border-white/10 px-1 py-1.5 text-center text-surface-200"
          animate={live ? { opacity: [0.55, 1, 0.55] } : { opacity: 1 }}
          transition={{ duration: 2 + i * 0.4, repeat: live ? Infinity : 0 }}
        >
          {v}
        </motion.div>
      ))}
    </div>
  );
}
