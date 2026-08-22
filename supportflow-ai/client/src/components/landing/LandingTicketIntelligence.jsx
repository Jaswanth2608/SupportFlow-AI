import { motion } from 'framer-motion';
import { FileText, Tags, AlertTriangle, BarChart2 } from 'lucide-react';

const features = [
  { icon: Tags, label: 'Auto-categorization', description: 'Tickets are automatically classified by topic and intent.' },
  { icon: AlertTriangle, label: 'Priority detection', description: 'Urgency and impact assessed in real-time.' },
  { icon: FileText, label: 'Smart summaries', description: 'Concise AI-generated summaries of every ticket.' },
  { icon: BarChart2, label: 'Confidence scoring', description: 'Transparent AI confidence for every decision.' },
];

export default function LandingTicketIntelligence() {
  return (
    <section id="product" className="py-24 px-6 bg-surface-50">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left: Copy */}
          <div>
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-sm font-semibold text-brand-600 uppercase tracking-wider mb-3"
            >
              Ticket Intelligence
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-3xl md:text-4xl font-bold text-surface-900 mb-6"
            >
              Every ticket understood
              <br />
              before a human reads it
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-lg text-surface-500 mb-8 leading-relaxed"
            >
              AI agents analyze incoming tickets in real-time, extracting key information,
              assessing urgency, and preparing resolution recommendations — so your team
              can focus on the complex issues that matter.
            </motion.p>

            <div className="grid sm:grid-cols-2 gap-4">
              {features.map(({ icon: Icon, label, description }, i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                  className="flex gap-3"
                >
                  <div className="p-2 rounded-lg bg-white border border-surface-200 h-fit">
                    <Icon className="w-4 h-4 text-brand-600" />
                  </div>
                  <div>
                    <p className="font-medium text-surface-900 text-sm">{label}</p>
                    <p className="text-sm text-surface-500 mt-0.5">{description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right: Visual mockup */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="card p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-surface-900">Ticket #4821</p>
                <p className="text-sm text-surface-500">Cannot access billing portal</p>
              </div>
              <span className="badge bg-red-100 text-red-800">High Priority</span>
            </div>
            <div className="h-px bg-surface-100" />
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Category</span>
                <span className="font-medium text-surface-900">Billing</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Sentiment</span>
                <span className="font-medium text-orange-600">Frustrated</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">AI Confidence</span>
                <span className="font-medium text-green-600">94%</span>
              </div>
            </div>
            <div className="h-px bg-surface-100" />
            <div>
              <p className="text-xs font-medium text-surface-500 uppercase tracking-wider mb-1">AI Summary</p>
              <p className="text-sm text-surface-600 leading-relaxed">
                Customer unable to access billing portal, receiving 403 error.
                Needs to update payment method before next billing cycle.
                Possible authentication token expiration.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
