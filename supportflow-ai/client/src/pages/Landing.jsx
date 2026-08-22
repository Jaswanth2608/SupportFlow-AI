import { useCallback, useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Zap } from 'lucide-react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingFooter from '../components/landing/LandingFooter';
import HeroScene from '../components/landing/HeroScene';
import HeroUniverse from '../components/landing/hero3d/HeroUniverse';
import HeroBridge from '../components/landing/HeroBridge';
import WorkflowFlow from '../components/landing/WorkflowFlow';
import IntelligenceShowcase from '../components/landing/IntelligenceShowcase';
import ProductShowcase from '../components/landing/ProductShowcase';
import FeatureGrid from '../components/landing/FeatureGrid';
import CinematicCTA from '../components/landing/CinematicCTA';
import { useMouse } from '../hooks/useMouse';

export default function Landing() {
  const mouse = useMouse();
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const widthMq = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setReducedMotion(mq.matches);
      setIsMobile(widthMq.matches);
    };
    sync();
    mq.addEventListener('change', sync);
    widthMq.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      widthMq.removeEventListener('change', sync);
    };
  }, []);

  return (
    <div id="top" className="min-h-screen bg-surface-950 text-surface-100 overflow-x-hidden">
      <LandingNavbar />
      <HeroSection
        mouse={reducedMotion ? { x: 0.5, y: 0.5 } : mouse}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />
      <HeroBridge reducedMotion={reducedMotion} isMobile={isMobile} />
      <WorkflowFlow reducedMotion={reducedMotion} isMobile={isMobile} />
      <IntelligenceShowcase reducedMotion={reducedMotion} isMobile={isMobile} />
      <ProductShowcase reducedMotion={reducedMotion} isMobile={isMobile} />
      <FeatureGrid reducedMotion={reducedMotion} isMobile={isMobile} />
      <CinematicCTA reducedMotion={reducedMotion} isMobile={isMobile} />
      <LandingFooter />
    </div>
  );
}

function HeroSection({ mouse, reducedMotion, isMobile }) {
  const ref = useRef(null);
  const scrollRef = useRef(0);
  const [webglReady, setWebglReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(reducedMotion);
  const onUnavailable = useCallback(() => setWebglUnavailable(true), []);
  const onReady = useCallback(() => setWebglReady(true), []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    scrollRef.current = v;
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, reducedMotion ? 0 : -20]);
  const opacity = useTransform(scrollYProgress, [0, 0.9], [1, reducedMotion ? 1 : 0.72]);
  const sceneFade = useTransform(scrollYProgress, [0.12, 0.95], [1, reducedMotion ? 1 : 0.08]);
  const line1 = ['Turn', 'Every', 'Support', 'Ticket'];
  const line2 = ['Into', 'an', 'Intelligent', 'Decision'];
  const showCssHero = reducedMotion || webglUnavailable || !webglReady;
  const [cssMounted, setCssMounted] = useState(true);

  useEffect(() => {
    if (!webglReady || reducedMotion || webglUnavailable) {
      setCssMounted(true);
      return undefined;
    }
    const id = window.setTimeout(() => setCssMounted(false), 560);
    return () => window.clearTimeout(id);
  }, [webglReady, reducedMotion, webglUnavailable]);

  return (
    <section ref={ref} id="hero" className="relative pt-16">
      <div className="relative min-h-[calc(100svh-4rem)] max-h-[920px] flex items-center py-10 lg:py-12 overflow-x-hidden">
        <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none" />
        {!reducedMotion && (
          <motion.div className="absolute inset-0 pointer-events-none" style={{ opacity: sceneFade }}>
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: webglReady ? 1 : 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            >
              <HeroUniverse
                reducedMotion={reducedMotion}
                isMobile={isMobile}
                mouse={mouse}
                scrollRef={scrollRef}
                onUnavailable={onUnavailable}
                onReady={onReady}
              />
            </motion.div>
          </motion.div>
        )}

        <motion.div
          style={{ y, opacity }}
          className="relative z-10 w-full max-w-6xl mx-auto px-6 grid lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-10 items-center"
        >
          <div className="text-center lg:text-left">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.08 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-500/10 border border-brand-500/20 mb-5"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
              <span className="text-xs text-brand-300 font-medium">AI support intelligence</span>
            </motion.div>

            <h1 className="text-[2.15rem] sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-display leading-[1.05] text-white">
              <span className="block">
                {line1.map((word, i) => (
                  <motion.span
                    key={word}
                    className="inline-block mr-[0.28em]"
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.25 + i * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {word}
                  </motion.span>
                ))}
              </span>
              <span className="block text-gradient mt-1">
                {line2.map((word, i) => (
                  <motion.span
                    key={word}
                    className="inline-block mr-[0.28em]"
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.42 + i * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {word}
                  </motion.span>
                ))}
              </span>
            </h1>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.95 }}
              className="mt-4 text-[15px] sm:text-base text-surface-400 max-w-lg mx-auto lg:mx-0 leading-relaxed"
            >
              Analyze intent, retrieve knowledge, learn from similar cases, and recommend the next action — with a human still in control.
            </motion.div>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 1.15 }}
              className="mt-7 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-3"
            >
              <Link to="/signup" className="btn-primary px-6 py-2.5">
                <Zap className="w-4 h-4" />
                Get Started
              </Link>
              <a href="#product" className="btn-secondary px-6 py-2.5">
                See the product
                <ArrowRight className="w-4 h-4" />
              </a>
            </motion.div>
          </div>

          <motion.div
            animate={{ opacity: showCssHero ? 1 : 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="relative pointer-events-none lg:min-h-[420px]"
          >
            {cssMounted && (
              <HeroScene reducedMotion={reducedMotion} mouse={mouse} />
            )}
          </motion.div>
        </motion.div>
        <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-b from-transparent to-surface-950 pointer-events-none z-[6]" />
      </div>
    </section>
  );
}
