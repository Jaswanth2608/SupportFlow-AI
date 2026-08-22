import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function LandingCTA() {
  return (
    <section className="py-24 px-6 bg-surface-900">
      <div className="max-w-4xl mx-auto text-center">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-3xl md:text-5xl font-bold text-white mb-6"
        >
          Ready to transform your support?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-lg text-surface-400 mb-10 max-w-xl mx-auto"
        >
          Join teams using AI to resolve customer issues faster, smarter, and at scale.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-brand-600 text-white font-medium rounded-lg hover:bg-brand-700 transition-colors text-base"
          >
            Get Started Free
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-surface-800 text-white font-medium rounded-lg hover:bg-surface-700 transition-colors border border-surface-700 text-base"
          >
            Schedule a Demo
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
