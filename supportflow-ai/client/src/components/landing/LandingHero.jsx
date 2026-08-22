import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';

/**
 * Hero section with a clean, premium feel.
 * 
 * ARCHITECTURE NOTE: The hero-inner div is structured so a 3D scroll-trigger
 * experience (React Three Fiber, Spline, or similar) can be injected as a
 * child of the hero section without restructuring the page. The existing
 * content sits in a flex column; a 3D canvas can be absolutely positioned
 * or placed alongside the text in a grid.
 */
export default function LandingHero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-brand-50/50 via-white to-white" />

      {/* Decorative elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-100/30 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-100/30 rounded-full blur-3xl" />

      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-sm font-medium mb-8"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
          AI-Powered Customer Support
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-5xl md:text-7xl font-bold text-surface-900 tracking-tight leading-[1.1]"
        >
          Resolve customer issues
          <br />
          <span className="bg-gradient-to-r from-brand-600 to-indigo-600 bg-clip-text text-transparent">
            with an AI support team
          </span>
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-6 text-lg md:text-xl text-surface-500 max-w-2xl mx-auto leading-relaxed"
        >
          An AI support team that investigates, understands, and acts.
          Automate resolution while keeping humans in control.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link to="/signup" className="btn-primary px-8 py-3 text-base">
            Get Started
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button className="btn-secondary px-8 py-3 text-base">
            <Play className="w-4 h-4" />
            View Demo
          </button>
        </motion.div>

        {/* Trust indicators */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="mt-16 flex items-center justify-center gap-8 text-sm text-surface-400"
        >
          <span>SOC 2 Compliant</span>
          <span className="w-1 h-1 rounded-full bg-surface-300" />
          <span>GDPR Ready</span>
          <span className="w-1 h-1 rounded-full bg-surface-300" />
          <span>99.9% Uptime</span>
        </motion.div>
      </div>

      {/* 3D Integration Point: A canvas or component can be mounted here or alongside the hero content */}
      <div id="hero-3d-anchor" className="absolute inset-0 pointer-events-none" aria-hidden="true" />
    </section>
  );
}
