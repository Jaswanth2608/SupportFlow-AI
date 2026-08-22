import { motion } from 'framer-motion';
import { TrendingUp, Clock, Target, Zap } from 'lucide-react';

const metrics = [
  { icon: Target, label: 'Resolution Rate', value: '94%', description: 'Issues resolved without escalation' },
  { icon: Zap, label: 'AI Resolution', value: '67%', description: 'Fully automated by AI agents' },
  { icon: Clock, label: 'Avg. Resolution', value: '2.4h', description: 'Down from 18h without AI' },
  { icon: TrendingUp, label: 'CSAT Score', value: '4.8/5', description: 'Customer satisfaction rating' },
];

export default function LandingAnalytics() {
  return (
    <section id="analytics" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-sm font-semibold text-brand-600 uppercase tracking-wider mb-3"
          >
            Analytics
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-4xl font-bold text-surface-900"
          >
            Insights that drive decisions
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="mt-4 text-lg text-surface-500 max-w-2xl mx-auto"
          >
            Real-time dashboards showing AI performance, ticket trends, and team metrics.
          </motion.p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {metrics.map(({ icon: Icon, label, value, description }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="card p-6 text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center mx-auto mb-4">
                <Icon className="w-5 h-5 text-brand-600" />
              </div>
              <p className="text-3xl font-bold text-surface-900">{value}</p>
              <p className="text-sm font-medium text-surface-700 mt-1">{label}</p>
              <p className="text-xs text-surface-500 mt-1">{description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
