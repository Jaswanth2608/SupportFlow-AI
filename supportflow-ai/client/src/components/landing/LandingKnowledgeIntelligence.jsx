import { motion } from 'framer-motion';
import { BookOpen, Search, Sparkles, RefreshCw } from 'lucide-react';

export default function LandingKnowledgeIntelligence() {
  return (
    <section className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left: Visual */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="card p-6 space-y-4 order-2 lg:order-1"
          >
            <div className="flex items-center gap-2 mb-2">
              <Search className="w-4 h-4 text-brand-500" />
              <span className="text-sm font-medium text-surface-600">Semantic Search</span>
            </div>
            <div className="relative">
              <input
                type="text"
                disabled
                placeholder="How to configure SSO with Okta..."
                className="input pr-10 bg-surface-50"
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
            </div>
            <div className="space-y-3 mt-4">
              {[
                { title: 'SSO Configuration Guide', relevance: '98%', category: 'Technical' },
                { title: 'Okta Integration Setup', relevance: '91%', category: 'Technical' },
                { title: 'Enterprise Security Settings', relevance: '84%', category: 'Security' },
              ].map((doc, i) => (
                <motion.div
                  key={doc.title}
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  className="flex items-center justify-between p-3 rounded-lg bg-surface-50 border border-surface-100"
                >
                  <div className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4 text-surface-400" />
                    <div>
                      <p className="text-sm font-medium text-surface-900">{doc.title}</p>
                      <p className="text-xs text-surface-500">{doc.category}</p>
                    </div>
                  </div>
                  <span className="badge bg-green-100 text-green-700">{doc.relevance}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Right: Copy */}
          <div className="order-1 lg:order-2">
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-sm font-semibold text-brand-600 uppercase tracking-wider mb-3"
            >
              Knowledge Intelligence
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-3xl md:text-4xl font-bold text-surface-900 mb-6"
            >
              Your knowledge base,
              <br />
              intelligently connected
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-lg text-surface-500 mb-8 leading-relaxed"
            >
              RAG-powered retrieval finds the most relevant knowledge articles for every ticket.
              AI agents surface answers from your documentation, past resolutions, and internal wikis
              — before a human agent even opens the ticket.
            </motion.p>

            <div className="space-y-4">
              {[
                { icon: Sparkles, text: 'Semantic search across all documentation' },
                { icon: RefreshCw, text: 'Automatic knowledge base updates from resolved tickets' },
                { icon: BookOpen, text: 'Chunked embeddings with pgvector for fast retrieval' },
              ].map(({ icon: Icon, text }, i) => (
                <motion.div
                  key={text}
                  initial={{ opacity: 0, x: 16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + i * 0.08 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-sm text-surface-600">{text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
