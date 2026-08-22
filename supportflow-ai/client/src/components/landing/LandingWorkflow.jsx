import { motion } from 'framer-motion';
import { Upload, Brain, Search, Zap, CheckCircle } from 'lucide-react';

const steps = [
  { icon: Upload, title: 'Ticket Submitted', description: 'Customer submits a support ticket through any channel.' },
  { icon: Brain, title: 'AI Analysis', description: 'AI instantly analyzes content, sentiment, and urgency.' },
  { icon: Search, title: 'Knowledge Retrieval', description: 'Relevant docs and past resolutions are surfaced.' },
  { icon: Zap, title: 'Decision & Action', description: 'AI determines the best action — resolve or escalate.' },
  { icon: CheckCircle, title: 'Resolution', description: 'Issue is resolved or routed to the right human expert.' },
];

export default function LandingWorkflow() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-sm font-semibold text-brand-600 uppercase tracking-wider mb-3"
          >
            How It Works
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-4xl font-bold text-surface-900"
          >
            AI-powered support workflow
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="mt-4 text-lg text-surface-500 max-w-2xl mx-auto"
          >
            From ticket submission to resolution — every step is augmented by intelligent AI agents.
          </motion.p>
        </div>

        <div className="relative">
          {/* Connector line */}
          <div className="hidden lg:block absolute top-12 left-[10%] right-[10%] h-px bg-gradient-to-r from-transparent via-surface-200 to-transparent" />

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-8">
            {steps.map(({ icon: Icon, title, description }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="text-center relative"
              >
                <div className="w-14 h-14 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center mx-auto mb-4 relative z-10">
                  <Icon className="w-6 h-6 text-brand-600" />
                </div>
                <h3 className="font-semibold text-surface-900 mb-1">{title}</h3>
                <p className="text-sm text-surface-500 leading-relaxed">{description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
