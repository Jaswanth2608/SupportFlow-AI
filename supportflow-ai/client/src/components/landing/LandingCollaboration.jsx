import { motion } from 'framer-motion';
import { Users, Bot, ShieldCheck, MessageCircle } from 'lucide-react';

export default function LandingCollaboration() {
  return (
    <section className="py-24 px-6 bg-surface-50">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-sm font-semibold text-brand-600 uppercase tracking-wider mb-3"
          >
            Collaboration
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-4xl font-bold text-surface-900"
          >
            Humans + AI, working together
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="mt-4 text-lg text-surface-500 max-w-2xl mx-auto"
          >
            AI handles the routine. Humans handle the complex. Together, they deliver exceptional support.
          </motion.p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Bot,
              title: 'AI Investigation',
              description: 'AI agents analyze tickets, retrieve knowledge, and prepare recommendations.',
            },
            {
              icon: ShieldCheck,
              title: 'Controlled Actions',
              description: 'Every AI action is logged, auditable, and subject to human approval.',
            },
            {
              icon: MessageCircle,
              title: 'Smart Escalation',
              description: 'Low-confidence cases are automatically escalated to the right human expert.',
            },
            {
              icon: Users,
              title: 'Team Routing',
              description: 'Intelligent routing matches tickets to agents based on expertise and availability.',
            },
          ].map(({ icon: Icon, title, description }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="card p-6 hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center mb-4">
                <Icon className="w-5 h-5 text-brand-600" />
              </div>
              <h3 className="font-semibold text-surface-900 mb-2">{title}</h3>
              <p className="text-sm text-surface-500 leading-relaxed">{description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
