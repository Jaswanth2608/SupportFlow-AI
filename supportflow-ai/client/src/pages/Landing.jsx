import { useRef, useState, useEffect, useMemo } from 'react';
import { motion, useScroll, useTransform, useSpring, useInView } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Zap, Brain, Target, Shield,
  Ticket, BookOpen, Tag, Search, GitBranch,
  Sparkles, MessageSquare, CheckCircle2, Cpu, Activity,
  Users, Headphones, Database, Server, Bot,
} from 'lucide-react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingFooter from '../components/landing/LandingFooter';
import TicketFlowScene from '../components/landing/TicketFlowScene';
import { useMouse } from '../hooks/useMouse';
import { useTilt } from '../hooks/useTilt';

/* ── Constants ──────────────────────────────────────────── */
const PIPELINE_STAGES = [
  { icon: Ticket, label: 'Customer Ticket', short: 'TICKET', description: 'Ticket submitted with issue details', color: '#5c7cfa' },
  { icon: Brain, label: 'AI Understanding', short: 'ANALYZE', description: 'NLP extracts intent, entities, and sentiment', color: '#7c5cfc' },
  { icon: Tag, label: 'Classification', short: 'CLASSIFY', description: 'Category, priority, and sentiment scored', color: '#22b8cf' },
  { icon: Search, label: 'Knowledge Retrieval', short: 'KNOWLEDGE', description: 'Relevant articles matched by intent', color: '#40c879' },
  { icon: GitBranch, label: 'Historical Cases', short: 'HISTORY', description: 'Similar resolved tickets found', color: '#fcc419' },
  { icon: Zap, label: 'Decision Engine', short: 'DECIDE', description: 'Action recommended with confidence', color: '#5c7cfa' },
  { icon: CheckCircle2, label: 'Recommended Action', short: 'RESOLVE', description: 'Resolution and response generated', color: '#40c879' },
];

const FEATURES = [
  { icon: Brain, title: 'Intelligent Classification', description: 'Automatically categorizes tickets by intent, urgency, and sentiment using NLP analysis.', color: 'brand' },
  { icon: Search, title: 'Knowledge Intelligence', description: 'Retrieves relevant knowledge base articles matched by intent and keyword scoring.', color: 'purple' },
  { icon: GitBranch, title: 'Historical Pattern Matching', description: 'Finds similar resolved tickets to inform recommendations based on past outcomes.', color: 'cyan' },
  { icon: Zap, title: 'Decision Engine', description: 'Recommends the next best action: resolve, escalate, or request more information.', color: 'amber' },
  { icon: Shield, title: 'Confidence Scoring', description: 'Every recommendation includes a confidence score and detailed reasoning.', color: 'emerald' },
  { icon: MessageSquare, title: 'Response Generation', description: 'Generates suggested customer responses based on knowledge and ticket context.', color: 'brand' },
];

const DEMO_TICKET = {
  subject: 'I was charged twice for my monthly subscription',
  analysis: {
    detectedCategory: 'billing',
    categoryConfidence: 0.95,
    detectedPriority: 'medium',
    priorityConfidence: 0.72,
    sentiment: { label: 'neutral', score: -0.1 },
    overallConfidence: 0.87,
    resolution: 'Verify the transactions and refund the duplicate charge if confirmed.',
    suggestedResponse: "We've received your refund request and are reviewing the charge. If it is eligible for a refund, we'll process it and send you confirmation with the expected timeline.",
  },
  knowledge: [
    { title: 'Duplicate Subscription Charge / Double Billing', category: 'billing', relevanceScore: 0.88 },
  ],
  history: [
    { subject: 'Duplicate charge on monthly subscription', category: 'billing', status: 'resolved', similarity: 0.82 },
  ],
};

/* ── Main Component ─────────────────────────────────────── */
export default function Landing() {
  const mouse = useMouse();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <div id="top" className="min-h-screen bg-surface-950 text-surface-100 overflow-x-hidden">
      <LandingNavbar />
      <HeroSection mouse={mouse} reducedMotion={reducedMotion} />
      <ScrollStory />
      <LiveDemoSection />
      <FeaturesSection />
      <CapabilitiesSection />
      <TechnologySection />
      <FinalCTA />
      <LandingFooter />
    </div>
  );
}

/* ── Hero Section ───────────────────────────────────────── */
function HeroSection({ mouse, reducedMotion }) {
  const ref = useRef(null);
  const heroVisible = useInView(ref, { amount: 0.1 });
  const animate = !reducedMotion && heroVisible;
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  const coreRotateY = useTransform(scrollYProgress, [0, 1], [0, 180]);
  const coreScale = useTransform(scrollYProgress, [0, 0.3, 0.6], [1, 1.1, 0.7]);
  const coreOpacity = useTransform(scrollYProgress, [0.5, 0.9], [1, 0]);
  const coreZ = useTransform(scrollYProgress, [0, 0.5], [0, 200]);
  const ringScale1 = useTransform(scrollYProgress, [0, 0.3], [1, 1.6]);
  const ringScale2 = useTransform(scrollYProgress, [0, 0.3], [1, 1.4]);
  const ringOpacity = useTransform(scrollYProgress, [0.3, 0.6], [1, 0]);
  const bgShift = useTransform(scrollYProgress, [0, 1], [0, -150]);
  const textY = useTransform(scrollYProgress, [0, 0.3], [0, -60]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const ctaOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);

  const springConfig = { stiffness: 100, damping: 30, mass: 0.5 };
  const smoothRotateY = useSpring(coreRotateY, springConfig);
  const smoothScale = useSpring(coreScale, springConfig);
  const smoothZ = useSpring(coreZ, springConfig);
  const smoothRing1 = useSpring(ringScale1, springConfig);
  const smoothRing2 = useSpring(ringScale2, springConfig);

  const mx = (mouse.x - 0.5) * 20;
  const my = (mouse.y - 0.5) * 15;

  // Ambient particles — memoized, fewer on mobile
  const particles = useMemo(() => {
    const count = typeof window !== 'undefined' && window.innerWidth < 768 ? 12 : 24;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 1 + Math.random() * 2,
      duration: 15 + Math.random() * 20,
      delay: Math.random() * 10,
      opacity: 0.15 + Math.random() * 0.25,
      drift: (Math.random() - 0.5) * 30,
    }));
  }, []);

  return (
    <section ref={ref} id="hero" className="relative min-h-screen pt-16">
      <div className="relative min-h-[calc(100vh-4rem)] flex items-center overflow-x-hidden">
        {/* Ambient background */}
        <motion.div style={{ y: bgShift }} className="absolute inset-0">
          <div className="absolute top-1/3 left-1/4 w-[700px] h-[700px] bg-brand-600/8 rounded-full blur-[140px]" />
          <div className="absolute bottom-1/3 right-1/4 w-[500px] h-[500px] bg-accent/6 rounded-full blur-[120px]" />
          <div className="absolute inset-0 bg-grid opacity-30" />
          {/* Animated ambient light that follows scroll */}
          <motion.div
            style={{ opacity: useTransform(scrollYProgress, [0, 0.3, 0.6], [0.3, 0.6, 0]) }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] bg-brand-500/5 rounded-full blur-[200px]"
          />
        </motion.div>

        {/* Ambient particles */}
        {!reducedMotion && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {particles.map((p) => (
              <motion.div
                key={p.id}
                className="absolute rounded-full bg-brand-400"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  width: p.size,
                  height: p.size,
                  opacity: 0,
                }}
                animate={animate ? {
                  opacity: [0, p.opacity, p.opacity, 0],
                  y: [0, -40 - Math.random() * 30, -80 - Math.random() * 40],
                  x: [0, p.drift * 0.5, p.drift],
                } : { opacity: 0 }}
                transition={{
                  duration: p.duration,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              />
            ))}
          </div>
        )}

        {/* 3D AI Core Visualization */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-15 pointer-events-none hidden lg:block"
          style={{ perspective: '1200px', perspectiveOrigin: '50% 50%' }}
        >
          <motion.div
            style={{
              rotateY: smoothRotateY,
              scale: smoothScale,
              z: smoothZ,
              opacity: coreOpacity,
            }}
            className="relative w-80 h-80 md:w-[28rem] md:h-[28rem]"

          >
            {/* Central AI Core */}
            <motion.div
              animate={animate ? { rotateY: [0, 360] } : {}}
              transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              style={{ transformStyle: 'preserve-3d' }}
              className="absolute inset-0 flex items-center justify-center"
            >
              {/* Inner glow */}
              <div className="absolute w-24 h-24 rounded-full bg-brand-500/20 blur-[30px]" />

              {/* Central orb */}
              <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-brand-400 via-brand-500 to-accent flex items-center justify-center shadow-glow-lg z-10"
                style={{
                  transform: reducedMotion ? 'none' : `translate(${mx * 0.3}px, ${my * 0.3}px)`,
                }}
              >
                <div className="absolute inset-0 rounded-full bg-gradient-to-t from-transparent to-white/20" />
                <Cpu className="w-9 h-9 text-white relative z-10" />
                {/* Pulsing ring */}
                <motion.div
                  animate={animate ? { scale: [1, 1.5, 1], opacity: [0.4, 0, 0.4] } : {}}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 rounded-full border-2 border-brand-400/30"
                />
              </div>

              {/* Orbital Ring 1 */}
              <motion.div
                style={{ scale: smoothRing1, opacity: ringOpacity, transformStyle: 'preserve-3d', transform: 'rotateX(60deg) rotateZ(30deg)' }}
                className="absolute w-56 h-56 md:w-72 md:h-72 rounded-full border border-brand-500/15"
              >
                <div className="absolute w-3 h-3 rounded-full bg-brand-400/60 -top-1.5 left-1/2 -translate-x-1/2 shadow-glow" />
                <div className="absolute w-2 h-2 rounded-full bg-accent/50 bottom-2 right-4" />
              </motion.div>

              {/* Orbital Ring 2 */}
              <motion.div
                style={{ scale: smoothRing2, opacity: ringOpacity, transformStyle: 'preserve-3d', transform: 'rotateX(75deg) rotateZ(-45deg)' }}
                className="absolute w-64 h-64 md:w-80 md:h-80 rounded-full border border-surface-600/20"
              >
                <div className="absolute w-2.5 h-2.5 rounded-full bg-cyan-400/50 top-4 -left-1" />
                <div className="absolute w-2 h-2 rounded-full bg-emerald-400/40 bottom-6 left-8" />
              </motion.div>
            </motion.div>

            {/* Floating Data Nodes */}
            {/* Positions: desktop [x, y], mobile [x, y] — mobile uses ~60% offsets */}
            {[
              { icon: Ticket, pos: [-130, -90], mpos: [-78, -55], delay: 0, label: 'Tickets' },
              { icon: BookOpen, pos: [130, -90], mpos: [78, -55], delay: 0.15, label: 'Knowledge' },
              { icon: Brain, pos: [-150, 50], mpos: [-90, 35], delay: 0.3, label: 'Analysis' },
              { icon: GitBranch, pos: [150, 50], mpos: [90, 35], delay: 0.45, label: 'History' },
              { icon: Zap, pos: [-90, 130], mpos: [-55, 85], delay: 0.6, label: 'Decisions' },
              { icon: Target, pos: [90, 130], mpos: [55, 85], delay: 0.75, label: 'Actions' },
            ].map((node, i) => {
              const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
              const [nx, ny] = isMobile ? node.mpos : node.pos;
              return (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.8 + node.delay, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
                className="absolute"
                style={{
                  top: `calc(50% + ${ny}px)`,
                  left: `calc(50% + ${nx}px)`,
                  transform: `translate(-50%, -50%) translate(${mx * (0.2 + i * 0.05)}px, ${my * (0.2 + i * 0.05)}px)`,
                }}
              >
                <motion.div
                  animate={animate ? { y: [0, -5, 0] } : {}}
                  transition={{ duration: 3 + i * 0.7, repeat: Infinity, ease: 'easeInOut' }}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div className="w-11 h-11 rounded-xl bg-surface-800/80 border border-surface-700/50 flex items-center justify-center backdrop-blur-sm hover:border-brand-500/30 transition-colors duration-300">
                    <node.icon className="w-5 h-5 text-brand-400" />
                  </div>
                  <span className="text-[10px] text-surface-500 font-medium whitespace-nowrap">{node.label}</span>
                </motion.div>
              </motion.div>
              );
            })}

            {/* Connection lines (SVG) */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }} aria-hidden="true">
              {[
                [140, 50, 110, 30],   // core to Tickets
                [140, 50, 170, 30],   // core to Knowledge
                [140, 50, 90, 90],    // core to Analysis
                [140, 50, 190, 90],   // core to History
                [140, 50, 110, 170],  // core to Decisions
                [140, 50, 170, 170],  // core to Actions
              ].map(([x1, y1, x2, y2], i) => (
                <motion.line
                  key={i}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke="rgba(92,124,250,0.08)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ delay: 1 + i * 0.1, duration: 0.8 }}
                />
              ))}
            </svg>
          </motion.div>
        </div>

        {/* Hero Text */}
        <motion.div
          style={{ y: textY, opacity: textOpacity }}
          className="relative z-10 w-full max-w-7xl mx-auto px-6 py-16 lg:py-20 grid lg:grid-cols-2 gap-10 lg:gap-8 items-center"
        >
          <div className="text-center lg:text-left">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-500/10 border border-brand-500/20 mb-8"
          >
            <Sparkles className="w-4 h-4 text-brand-400" />
            <span className="text-sm text-brand-300 font-medium">AI-Powered Support Intelligence</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-4xl md:text-6xl lg:text-7xl font-black tracking-display mb-6 leading-[0.95]"
          >
            <span className="text-white">Turn Every</span>
            <br />
            <span className="text-gradient">Support Ticket</span>
            <br />
            <span className="text-white">Into an</span>{' '}
            <span className="text-gradient">Intelligent Decision</span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="text-lg md:text-xl text-surface-400 max-w-xl mx-auto lg:mx-0 mb-10 leading-relaxed"
          >
            SupportFlow AI analyzes customer conversations, understands intent, retrieves
            relevant knowledge, learns from similar resolved tickets, and recommends
            the next best action.
          </motion.p>

          {/* CTAs */}
          <motion.div
            style={{ opacity: ctaOpacity }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7 }}
            className="flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-4"
          >
            <Link to="/signup" className="btn-primary text-base px-8 py-3">
              <Zap className="w-5 h-5" />
              Get Started
            </Link>
            <a href="#workflow" className="btn-secondary text-base px-8 py-3">
              See how it works
              <ArrowRight className="w-5 h-5" />
            </a>
          </motion.div>
          </div>

          <TicketFlowScene reducedMotion={reducedMotion} mouse={mouse} />
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2 }}
          style={{ opacity: useTransform(scrollYProgress, [0, 0.1], [1, 0]) }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10"
        >
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className="flex flex-col items-center gap-2"
          >
            <span className="text-[10px] text-surface-500 uppercase tracking-widest font-medium">Scroll to explore</span>
            <div className="w-6 h-10 rounded-full border-2 border-surface-700 flex items-start justify-center p-1.5" role="img" aria-label="Scroll indicator">
              <motion.div
                animate={{ y: [0, 12, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                className="w-1.5 h-1.5 rounded-full bg-brand-400"
              />
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/* ── Scroll Story Sections ──────────────────────────────── */
function ScrollStory() {
  return (
    <div id="workflow" className="relative scroll-mt-20">
      <StoryDivider />
      <StorySectionIntro />
      <StorySectionPipeline />
      <StorySectionAnalysis />
      <StorySectionKnowledge />
      <StorySectionHistory />
      <StorySectionDecision />
      <StoryDivider />
    </div>
  );
}

function StoryDivider() {
  return (
    <div className="relative h-px">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-700 to-transparent" />
    </div>
  );
}

/* ── Section Wrapper with scroll parallax ───────────────── */
function StorySection({ children, className = '', id }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 0.18], [32, 0]);
  const opacity = useTransform(scrollYProgress, [0, 0.12], [0.35, 1]);

  return (
    <section ref={ref} id={id} className={`relative py-24 md:py-32 scroll-mt-20 ${className}`}>
      <motion.div style={{ y, opacity }} className="max-w-6xl mx-auto px-6">
        {children}
      </motion.div>
    </section>
  );
}

/* ── Section Header ─────────────────────────────────────── */
function SectionHeader({ step, label, title, description }) {
  return (
    <div className="text-center mb-16">
      {step && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-500/10 border border-brand-500/20 mb-6"
        >
          <Activity className="w-3 h-3 text-brand-400" />
          <span className="text-xs font-mono text-brand-400">{step}</span>
        </motion.div>
      )}
      {label && (
        <span className="text-xs font-medium text-brand-400 uppercase tracking-widest mb-4 block">{label}</span>
      )}
      <h2 className="text-3xl md:text-5xl font-bold text-white mb-4">{title}</h2>
      {description && (
        <p className="text-surface-400 text-lg max-w-2xl mx-auto">{description}</p>
      )}
    </div>
  );
}

/* ── Story: Intro ───────────────────────────────────────── */
function StorySectionIntro() {
  return (
    <StorySection>
      <SectionHeader
        step="STEP 01 — INTAKE"
        label="How It Works"
        title="Every Ticket Becomes Intelligence"
        description="When a customer submits a support ticket, SupportFlow AI immediately begins analyzing the conversation to understand intent, urgency, and context."
      />

      {/* Floating ticket card */}
      <div className="flex justify-center" style={{ perspective: '1000px' }}>
        <motion.div
          whileInView={{ rotateX: 0, rotateY: 0 }}
          initial={{ rotateX: 15, rotateY: -10, opacity: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="card-glass p-6 md:p-8 max-w-lg w-full"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-brand-500/10 border border-brand-500/20">
              <Ticket className="w-5 h-5 text-brand-400" />
            </div>
            <span className="text-xs font-mono text-surface-500 uppercase tracking-wider">Incoming Ticket</span>
          </div>
          <p className="text-surface-200 text-lg font-medium mb-3">
            "I was charged twice for my monthly subscription"
          </p>
          <div className="flex items-center gap-3">
            <span className="badge-info text-xs">New</span>
            <span className="text-xs text-surface-500">Customer billing inquiry</span>
          </div>
        </motion.div>
      </div>
    </StorySection>
  );
}

/* ── Story: Pipeline ────────────────────────────────────── */
function StorySectionPipeline() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start center', 'end center'],
  });

  return (
    <section ref={ref} className="relative py-24 md:py-32">
      <div className="max-w-6xl mx-auto px-6">
        <SectionHeader
          step="STEP 02 — PIPELINE"
          label="Intelligence Flow"
          title="The AI Investigation Pipeline"
          description="Every ticket flows through a multi-stage intelligence pipeline that understands, analyzes, and recommends the best resolution."
        />

        <div className="relative">
          {/* Vertical connection line */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px hidden lg:block" style={{ transform: 'translateX(-50%)' }}>
            <motion.div
              style={{ scaleY: scrollYProgress, transformOrigin: 'top' }}
              className="w-full h-full bg-gradient-to-b from-brand-500/40 via-accent/30 to-emerald-500/20"
            />
          </div>

          <div className="space-y-4">
            {PIPELINE_STAGES.map((stage, i) => (
              <PipelineStageNode key={i} stage={stage} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PipelineStageNode({ stage, index }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false, margin: '-15% 0px' });
  const isEven = index % 2 === 0;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: isEven ? -40 : 40 }}
      animate={isInView ? { opacity: 1, x: 0 } : {}}
      transition={{ duration: 0.5, delay: 0.05 }}
      className={`flex items-center gap-6 ${isEven ? 'lg:flex-row' : 'lg:flex-row-reverse'} lg:justify-center`}
    >
      <div className={`flex-1 max-w-md ${isEven ? 'lg:text-right' : 'lg:text-left'}`}>
        <motion.div
          whileHover={{ scale: 1.02, y: -2 }}
          className="card-glass p-5 inline-block w-full"
        >
          <div className={`flex items-center gap-3 mb-2 ${isEven ? 'lg:flex-row-reverse' : ''}`}>
            <div className="p-2 rounded-xl border shrink-0" style={{ backgroundColor: `${stage.color}15`, borderColor: `${stage.color}30` }}>
              <stage.icon className="w-5 h-5" style={{ color: stage.color }} />
            </div>
            <div className={isEven ? 'lg:text-right' : ''}>
              <span className="text-[10px] text-surface-500 font-mono">Step {index + 1}</span>
              <h3 className="text-sm font-semibold text-white">{stage.label}</h3>
            </div>
          </div>
          <p className="text-xs text-surface-400">{stage.description}</p>
        </motion.div>
      </div>
      {/* Node dot */}
      <motion.div
        initial={{ scale: 0 }}
        animate={isInView ? { scale: 1 } : { scale: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 300, damping: 20 }}
        className="hidden lg:flex w-4 h-4 rounded-full border-2 shrink-0 items-center justify-center"
        style={{ borderColor: stage.color, backgroundColor: isInView ? `${stage.color}40` : 'transparent' }}
      >
        <motion.div
          animate={isInView ? { scale: [0, 1.2, 1] } : {}}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: stage.color }}
        />
      </motion.div>
      <div className="flex-1 max-w-md hidden lg:block" />
    </motion.div>
  );
}

/* ── Story: AI Analysis ─────────────────────────────────── */
function StorySectionAnalysis() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const rotateX = useTransform(scrollYProgress, [0.1, 0.5], [12, 0]);
  const rotateY = useTransform(scrollYProgress, [0.1, 0.5], [-8, 0]);
  const panelX = useTransform(scrollYProgress, [0.2, 0.5], [80, 0]);
  const panelOpacity = useTransform(scrollYProgress, [0.15, 0.35], [0, 1]);

  return (
    <section ref={ref} className="relative py-24 md:py-32">
      {/* Background accent */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-brand-600/4 rounded-full blur-[150px]" />
      </div>

      <div className="max-w-6xl mx-auto px-6 relative">
        <SectionHeader
          step="STEP 03 — ANALYSIS"
          label="Deep Understanding"
          title="AI Classification & Sentiment"
          description="The AI engine analyzes the ticket in real-time, detecting category, priority, sentiment, and confidence — all in milliseconds."
        />

        <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
          {/* Left: Ticket text */}
          <motion.div style={{ opacity: panelOpacity }} className="flex-1">
            <div className="card-glass p-6">
              <div className="text-xs font-mono text-surface-500 uppercase tracking-wider mb-3">Customer Message</div>
              <p className="text-surface-200 text-lg leading-relaxed mb-4">
                "I was charged twice for my monthly subscription. Both charges appeared on my credit card statement on the same date for the same amount."
              </p>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-emerald-400 font-medium">AI Processing</span>
              </div>
            </div>
          </motion.div>

          {/* Right: Analysis results */}
          <motion.div
            style={{ x: panelX, rotateX, rotateY, opacity: panelOpacity }}
            className="flex-1"
          >
            <div className="card-glass p-6 space-y-5">
              <div className="flex items-center gap-2 mb-1">
                <Brain className="w-5 h-5 text-brand-400" />
                <span className="text-xs font-medium text-surface-300 uppercase tracking-wider">AI Classification</span>
              </div>

              {/* Category */}
              <AnalysisRow label="Category" value="Billing" confidence={95} color="#5c7cfa" />
              <AnalysisRow label="Priority" value="Medium" confidence={72} color="#fcc419" />

              {/* Sentiment */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-surface-500">Sentiment</span>
                  <span className="text-sm font-medium text-surface-200">Neutral</span>
                </div>
                <div className="h-1.5 bg-surface-800 rounded-full overflow-hidden">
                  <div className="h-full w-1/2 bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full" />
                </div>
              </div>

              {/* Keywords */}
              <div>
                <span className="text-xs text-surface-500 block mb-2">Keywords</span>
                <div className="flex flex-wrap gap-1.5">
                  {['refund', 'duplicate charge', 'billing', 'subscription'].map((kw, ki) => (
                    <motion.span
                      key={kw}
                      initial={{ opacity: 0, scale: 0.8 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.4 + ki * 0.1, duration: 0.3 }}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-brand-500/10 text-brand-300 border border-brand-500/15"
                    >
                      {kw}
                    </motion.span>
                  ))}
                </div>
              </div>

              {/* Overall confidence ring */}
              <div className="flex items-center gap-4 pt-2">
                <ConfidenceRing value={87} size={64} />
                <div>
                  <div className="text-xs text-surface-500">Overall Confidence</div>
                  <div className="text-lg font-bold text-white">87%</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function AnalysisRow({ label, value, confidence, color }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-surface-500">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-surface-200">{value}</span>
          <span className="text-[10px] font-mono" style={{ color }}>{confidence}%</span>
        </div>
      </div>
      <div className="h-1.5 bg-surface-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          whileInView={{ width: `${confidence}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function ConfidenceRing({ value, size = 56 }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="4"
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="url(#confGrad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: true }}
          transition={{ duration: 1.5, ease: 'easeOut', delay: 0.5 }}
        />
        <defs>
          <linearGradient id="confGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5c7cfa" />
            <stop offset="100%" stopColor="#7c5cfc" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xs font-bold text-white">{value}</span>
      </div>
    </div>
  );
}

/* ── Story: Knowledge Retrieval ─────────────────────────── */
function StorySectionKnowledge() {
  const ref = useRef(null);
  const tilt = useTilt({ maxTilt: 5, perspective: 1000, scale: 1.02 });
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const irrelevantOpacity = useTransform(scrollYProgress, [0.2, 0.45], [0.6, 0.15]);
  const relevantScale = useTransform(scrollYProgress, [0.3, 0.55], [0.9, 1.05]);
  const relevantOpacity = useTransform(scrollYProgress, [0.3, 0.5], [0.4, 1]);
  const relevantGlow = useTransform(scrollYProgress, [0.4, 0.55], [0, 1]);

  return (
    <section ref={ref} className="relative py-24 md:py-32">
      <div className="max-w-6xl mx-auto px-6">
        <SectionHeader
          step="STEP 04 — RETRIEVAL"
          label="Knowledge Intelligence"
          title="Finding the Right Information"
          description="The AI searches the knowledge base using intent-based scoring, surfacing the most relevant articles for the specific issue."
        />

        <div className="relative max-w-4xl mx-auto" style={{ perspective: '1000px' }}>
          <div className="grid md:grid-cols-3 gap-4">
            {/* Irrelevant doc */}
            <motion.div style={{ opacity: irrelevantOpacity }} className="card-glass p-5">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-surface-500" />
                <span className="text-[10px] text-surface-500 font-mono">Unrelated</span>
              </div>
              <h4 className="text-sm text-surface-400 mb-1">Subscription Plan Upgrade</h4>
              <p className="text-xs text-surface-600">How to change your plan...</p>
            </motion.div>

            {/* Relevant doc - highlighted */}
            <motion.div
              ref={tilt.ref}
              style={{ ...tilt.style, scale: relevantScale, opacity: relevantOpacity }}
              onMouseMove={tilt.onMouseMove}
              onMouseLeave={tilt.onMouseLeave}
              className="card-glass p-5 border-brand-500/30 relative overflow-hidden cursor-default"
            >
              <motion.div
                style={{ opacity: relevantGlow }}
                className="absolute inset-0 bg-brand-500/5"
              />
              <div className="relative">
                <div className="flex items-center gap-2 mb-3">
                  <Search className="w-4 h-4 text-brand-400" />
                  <span className="text-[10px] text-brand-400 font-mono">Best Match</span>
                </div>
                <h4 className="text-sm text-white font-medium mb-1">Duplicate Subscription Charge</h4>
                <p className="text-xs text-surface-400 mb-3">Verification and refund procedure for duplicate billing...</p>
                <div className="flex items-center gap-2">
                  <div className="h-1 flex-1 bg-surface-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: '88%' }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, delay: 0.5 }}
                      className="h-full bg-brand-500 rounded-full"
                    />
                  </div>
                  <span className="text-[10px] text-brand-400 font-mono">88%</span>
                </div>
              </div>
            </motion.div>

            {/* Another irrelevant doc */}
            <motion.div style={{ opacity: irrelevantOpacity }} className="card-glass p-5">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-surface-500" />
                <span className="text-[10px] text-surface-500 font-mono">Unrelated</span>
              </div>
              <h4 className="text-sm text-surface-400 mb-1">Getting Started Guide</h4>
              <p className="text-xs text-surface-600">Setting up your account...</p>
            </motion.div>
          </div>

          {/* Connection line from ticket to best match */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none hidden md:block">
            <motion.line
              x1="50%" y1="0" x2="50%" y2="100%"
              stroke="rgba(92,124,250,0.2)"
              strokeWidth="1"
              strokeDasharray="6 4"
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.5, delay: 0.3 }}
            />
          </svg>
        </div>
      </div>
    </section>
  );
}

/* ── Story: Similar Tickets ─────────────────────────────── */
function StorySectionHistory() {
  return (
    <section className="relative py-24 md:py-32">
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/4 rounded-full blur-[130px]" />
      </div>

      <div className="max-w-6xl mx-auto px-6 relative">
        <SectionHeader
          step="STEP 05 — HISTORY"
          label="Historical Intelligence"
          title="Learning from Past Resolutions"
          description="The AI finds similar resolved tickets and uses their outcomes to inform the current recommendation."
        />

        <div className="flex flex-col md:flex-row items-center gap-6 max-w-4xl mx-auto">
          {/* Stacked similar tickets at different depths */}
          {[
            { subject: 'Request to cancel subscription', category: 'billing', similarity: 0.31, z: -40, opacity: 0.3 },
            { subject: 'Payment failed for annual renewal', category: 'billing', similarity: 0.45, z: -20, opacity: 0.5 },
            { subject: 'Duplicate charge on monthly subscription', category: 'billing', similarity: 0.82, z: 0, opacity: 1 },
          ].map((ticket, i) => {
            const Card = i === 2 ? TiltableCard : motion.div;
            const cardProps = i === 2
              ? { tilt: { maxTilt: 5, perspective: 1000, scale: 1.02 } }
              : {
                  initial: { opacity: 0, y: 30, z: ticket.z - 50 },
                  whileInView: { opacity: ticket.opacity, y: 0, z: ticket.z },
                  viewport: { once: true },
                  transition: { duration: 0.6, delay: i * 0.15 },
                  whileHover: { z: 20, scale: 1.03 },
                };
            return (
            <Card
              key={i}
              {...cardProps}
              className={`card-glass p-5 w-full md:w-80 ${i === 2 ? 'border-brand-500/20 ring-1 ring-brand-500/10' : ''}`}
              style={{
                transformStyle: 'preserve-3d',
                transform: `translateZ(${ticket.z}px)`,
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-surface-200 font-medium truncate pr-2">{ticket.subject}</span>
                <span className="text-xs font-mono text-brand-400 shrink-0">{Math.round(ticket.similarity * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="badge-success text-[10px]">resolved</span>
                <span className="text-[10px] text-surface-500 capitalize">{ticket.category}</span>
              </div>
              {/* Similarity visualization */}
              <div className="mt-3 h-1 bg-surface-800 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${ticket.similarity * 100}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, delay: 0.3 + i * 0.2 }}
                  className="h-full rounded-full"
                  style={{
                    background: ticket.similarity > 0.7
                      ? 'linear-gradient(90deg, #5c7cfa, #7c5cfc)'
                      : ticket.similarity > 0.4
                      ? 'linear-gradient(90deg, #495057, #868e96)'
                      : 'linear-gradient(90deg, #343a40, #495057)',
                  }}
                />
              </div>
            </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── Story: AI Decision ─────────────────────────────────── */
function StorySectionDecision() {
  const actions = [
    { label: 'ANALYZE', active: false, color: '#868e96' },
    { label: 'REFUND', active: true, color: '#5c7cfa' },
    { label: 'ESCALATE', active: false, color: '#868e96' },
    { label: 'RESPOND', active: false, color: '#868e96' },
    { label: 'RESOLVE', active: false, color: '#868e96' },
  ];

  return (
    <section className="relative py-24 md:py-32">
      <div className="max-w-6xl mx-auto px-6">
        <SectionHeader
          step="STEP 06 — DECISION"
          label="Decision Engine"
          title="Intelligent Action Selection"
          description="The AI evaluates multiple possible actions and selects the best path based on the ticket context, knowledge, and historical outcomes."
        />

        <div className="flex flex-col items-center gap-8 max-w-3xl mx-auto">
          {/* Central decision node */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, type: 'spring' }}
            className="w-20 h-20 rounded-full bg-gradient-to-br from-brand-500 to-accent flex items-center justify-center shadow-glow-lg"
          >
            <Zap className="w-8 h-8 text-white" />
          </motion.div>

          {/* Decision paths */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {actions.map((action, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + i * 0.1 }}
                whileHover={{ scale: 1.05, y: -2 }}
                className={`px-5 py-3 rounded-xl border text-sm font-mono font-medium transition-all duration-300 ${
                  action.active
                    ? 'bg-brand-500/15 border-brand-500/40 text-brand-300 shadow-glow'
                    : 'bg-surface-800/40 border-surface-700/30 text-surface-500'
                }`}
              >
                {action.active && (
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="absolute inset-0 rounded-xl bg-brand-500/10"
                  />
                )}
                <span className="relative z-10">{action.label}</span>
              </motion.div>
            ))}
          </div>

          {/* Selected path indicator */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.8 }}
            className="card-glass p-6 max-w-md w-full text-center"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <Target className="w-4 h-4 text-brand-400" />
              <span className="text-xs font-mono text-brand-400">Selected Action</span>
            </div>
            <p className="text-surface-200 font-medium">Process Refund</p>
            <p className="text-xs text-surface-500 mt-1">Confidence: 87%</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/* ── Live Demo Section ──────────────────────────────────── */
function LiveDemoSection() {
  const { analysis, knowledge, history } = DEMO_TICKET;

  return (
    <StorySection>
      <SectionHeader
        step="DEMO"
        label="See It In Action"
        title="Watch the AI Think"
        description="A real-time visualization of how SupportFlow AI processes a support ticket end-to-end."
      />

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="card-glass p-6 md:p-8 max-w-5xl mx-auto"
      >
        {/* Ticket header */}
        <div className="flex items-start gap-4 mb-6 pb-6 border-b border-surface-800/60">
          <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/20 shrink-0">
            <Ticket className="w-5 h-5 text-brand-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white mb-1">{DEMO_TICKET.subject}</h3>
            <div className="flex items-center gap-3 text-xs text-surface-500">
              <span>Customer message</span>
              <span className="text-surface-700">•</span>
              <span className="text-emerald-400 flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                AI Processing
              </span>
            </div>
          </div>
        </div>

        {/* Results grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Left: Classification */}
          <div className="space-y-4">
            <DemoCard icon={Brain} title="AI Understanding">
              <div className="space-y-3">
                <DemoRow label="Category" value={capitalize(analysis.detectedCategory)} badge={`${Math.round(analysis.categoryConfidence * 100)}%`} />
                <DemoRow label="Priority" value={capitalize(analysis.detectedPriority)} badge={`${Math.round(analysis.priorityConfidence * 100)}%`} />
                <DemoRow label="Sentiment" value={capitalize(analysis.sentiment.label)} />
                <DemoRow label="Confidence" value={`${Math.round(analysis.overallConfidence * 100)}%`} />
              </div>
            </DemoCard>

            <DemoCard icon={Search} title="Knowledge Intelligence">
              {knowledge.map((doc, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-surface-800/40 border border-surface-700/30">
                  <span className="text-sm text-surface-200 truncate pr-2">{doc.title}</span>
                  <span className="text-xs text-brand-400 font-mono shrink-0">{Math.round(doc.relevanceScore * 100)}%</span>
                </div>
              ))}
            </DemoCard>
          </div>

          {/* Right: Results */}
          <div className="space-y-4">
            <DemoCard icon={GitBranch} title="Similar Resolved Cases">
              {history.map((ticket, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-surface-800/40 border border-surface-700/30">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm text-surface-200 truncate pr-2">{ticket.subject}</span>
                    <span className="text-xs text-brand-400 font-mono shrink-0">{Math.round(ticket.similarity * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge-success text-[10px]">{ticket.status}</span>
                    <span className="text-[10px] text-surface-500 capitalize">{ticket.category}</span>
                  </div>
                </div>
              ))}
            </DemoCard>

            <DemoCard icon={Sparkles} title="Recommended Resolution">
              <p className="text-sm text-emerald-300 leading-relaxed">{analysis.resolution}</p>
            </DemoCard>

            <DemoCard icon={MessageSquare} title="Suggested Response">
              <p className="text-sm text-brand-200 leading-relaxed">{analysis.suggestedResponse}</p>
            </DemoCard>
          </div>
        </div>
      </motion.div>
    </StorySection>
  );
}

function DemoCard({ icon: Icon, title, children }) {
  return (
    <div className="rounded-xl bg-surface-800/30 border border-surface-700/30 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-brand-400" />
        <span className="text-xs font-medium text-surface-300 uppercase tracking-wider">{title}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function DemoRow({ label, value, badge }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-surface-500">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-surface-200">{value}</span>
        {badge && <span className="text-[10px] text-surface-500 font-mono">{badge}</span>}
      </div>
    </div>
  );
}

/* ── Features Section ───────────────────────────────────── */
function FeaturesSection() {
  return (
    <StorySection id="features">
      <SectionHeader
        label="Capabilities"
        title="Built for Intelligence"
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {FEATURES.map((feature, i) => (
          <FeatureCard key={i} feature={feature} index={i} />
        ))}
      </div>
    </StorySection>
  );
}

function FeatureCard({ feature, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 25 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      whileHover={{ y: -4, scale: 1.01 }}
      className="card-glass p-6 group hover:border-brand-500/20 transition-colors duration-300"
    >
      <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/20 w-fit mb-4 group-hover:scale-110 transition-transform duration-300">
        <feature.icon className="w-5 h-5 text-brand-400" />
      </div>
      <h3 className="text-base font-semibold text-white mb-2">{feature.title}</h3>
      <p className="text-sm text-surface-400 leading-relaxed">{feature.description}</p>
    </motion.div>
  );
}

function CapabilitiesSection() {
  return (
    <StorySection id="capabilities">
      <SectionHeader
        label="Built for both sides of support"
        title="Customer and agent workspaces"
        description="Customers get a clear path to answers. Agents get an investigation console with AI recommendations they can trust."
      />
      <div className="grid md:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="card-glass p-8"
        >
          <div className="w-11 h-11 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center mb-5">
            <Users className="w-5 h-5 text-brand-400" />
          </div>
          <h3 className="text-xl font-semibold text-white mb-3">Customers</h3>
          <ul className="space-y-3 text-sm text-surface-400">
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Create tickets with context in seconds</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Track status, priority, and AI-assisted updates</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Receive clear suggested resolutions</li>
          </ul>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="card-glass p-8"
        >
          <div className="w-11 h-11 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center mb-5">
            <Headphones className="w-5 h-5 text-accent-light" />
          </div>
          <h3 className="text-xl font-semibold text-white mb-3">Agents</h3>
          <ul className="space-y-3 text-sm text-surface-400">
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Queue, filter, and inspect every ticket</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Run Gemini or Ollama analysis from the ticket view</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Review knowledge, similar cases, and recommended actions</li>
          </ul>
        </motion.div>
      </div>
    </StorySection>
  );
}

function TechnologySection() {
  const items = [
    { icon: Brain, title: 'Gemini & Ollama', body: 'Switch AI providers without changing the ticket workflow.' },
    { icon: Database, title: 'MongoDB', body: 'Tickets and AI analysis persist so work survives reloads.' },
    { icon: Server, title: 'Express API', body: 'A dedicated investigation pipeline: context, decision, action.' },
    { icon: Bot, title: 'Agent tools', body: 'Knowledge search, similar tickets, and customer history gathered in-app.' },
  ];
  return (
    <StorySection id="technology">
      <SectionHeader
        label="Stack"
        title="Technology behind the investigation"
        description="Presentation labels only — the product still uses the same verified backend and providers."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item, i) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06 }}
            className="card p-5 hover:border-brand-500/20"
          >
            <item.icon className="w-5 h-5 text-brand-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1">{item.title}</h3>
            <p className="text-xs text-surface-400 leading-relaxed">{item.body}</p>
          </motion.div>
        ))}
      </div>
    </StorySection>
  );
}

/* ── Final CTA ──────────────────────────────────────────── */
function FinalCTA() {
  return (
    <section id="cta" className="relative py-32 overflow-x-hidden scroll-mt-20">
      {/* Background glow */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-600/6 rounded-full blur-[180px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 text-center relative">
        {/* Connected system visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-12"
        >
          <div className="flex items-center justify-center gap-3 mb-6 flex-wrap">
            {[Ticket, Brain, Search, GitBranch, Zap, CheckCircle2].map((Icon, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.5 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + i * 0.08 }}
                className="w-10 h-10 rounded-xl bg-surface-800/60 border border-surface-700/30 flex items-center justify-center"
              >
                <Icon className="w-5 h-5 text-brand-400" />
              </motion.div>
            ))}
          </div>
          <p className="text-sm text-surface-500 font-mono uppercase tracking-widest">Support, intelligently connected</p>
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="card-glass p-10 md:p-14 relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-brand-600/8 to-accent/5" />
          <div className="relative z-10">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Ready to Transform Your Support?
            </h2>
            <p className="text-surface-400 text-lg mb-8 max-w-xl mx-auto">
              Join the next generation of AI-powered customer support.
              Start resolving tickets intelligently today.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/signup" className="btn-primary text-base px-8 py-3">
                Get Started Free
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link to="/login" className="btn-secondary text-base px-8 py-3">
                View Demo
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ── Tiltable Card ─────────────────────────────────────── */
function TiltableCard({ children, className = '', tilt: tiltOpts, ...rest }) {
  const t = useTilt(tiltOpts);
  return (
    <div
      ref={t.ref}
      style={t.style}
      onMouseMove={t.onMouseMove}
      onMouseLeave={t.onMouseLeave}
      className={className}
      {...rest}
    >
      {children}
    </div>
  );
}

/* ── Helpers ────────────────────────────────────────────── */
function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ') : '';
}
