import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, BookOpen, FileText, X, Upload } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { useKnowledge } from '../hooks/useKnowledge';
import { formatDateTime, capitalize, truncate } from '../utils/helpers';
import { api } from '../services/api';
import { TicketListSkeleton } from '../components/Skeleton';

const CATEGORIES = ['all', 'general', 'technical', 'billing', 'onboarding', 'compliance', 'security'];

export default function KnowledgeBase() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [newDoc, setNewDoc] = useState({ title: '', content: '', category: 'general' });

  const filters = {};
  if (search) filters.search = search;
  if (category !== 'all') filters.category = category;

  const { documents, total, loading, refetch } = useKnowledge(filters);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!newDoc.title || !newDoc.content) return;
    try {
      await api.knowledge.create(newDoc);
      setNewDoc({ title: '', content: '', category: 'general' });
      setShowUpload(false);
      refetch();
    } catch {
      setShowUpload(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <PageHeader
        title="Knowledge Base"
        subtitle={`${total} documents`}
        actions={
          <button onClick={() => setShowUpload(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Document
          </button>
        }
      />

      {/* Search and filters */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10 text-sm" placeholder="Search knowledge base..." />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                  category === c
                    ? 'bg-brand-600 text-white shadow-glow'
                    : 'bg-surface-800/60 text-surface-400 hover:bg-surface-700/60 border border-surface-700/30'
                }`}
              >
                {capitalize(c)}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Document list */}
        <div className={`${selectedDoc ? 'lg:col-span-1' : 'lg:col-span-3'}`}>
          {loading ? (
            <TicketListSkeleton rows={4} />
          ) : documents.length === 0 ? (
            <div className="card p-16 text-center">
              <BookOpen className="w-10 h-10 mx-auto mb-3 text-surface-600" />
              <p className="text-surface-400 text-sm">No documents found</p>
            </div>
          ) : (
            <div className={`grid gap-4 ${selectedDoc ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
              {documents.map((doc) => (
                <motion.button
                  key={doc.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => setSelectedDoc(doc)}
                  className={`card p-5 text-left hover:border-surface-700/60 transition-all group ${
                    selectedDoc?.id === doc.id ? 'border-brand-500/30 shadow-glow' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 mb-3">
                    <div className="p-2 rounded-xl bg-brand-500/10 border border-brand-500/20 shrink-0 group-hover:scale-110 transition-transform">
                      <FileText className="w-4 h-4 text-brand-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-surface-200 truncate group-hover:text-white transition-colors">{doc.title}</h3>
                      <span className="inline-flex items-center px-2 py-0.5 mt-1 rounded-md text-[10px] font-medium bg-surface-800/60 text-surface-400 border border-surface-700/30">
                        {capitalize(doc.category)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-surface-500 leading-relaxed">{truncate(doc.content, 120)}</p>
                  <p className="text-[10px] text-surface-600 mt-3">{formatDateTime(doc.created_at)}</p>
                </motion.button>
              ))}
            </div>
          )}
        </div>

        {/* Detail panel */}
        <AnimatePresence>
          {selectedDoc && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="lg:col-span-2 card p-6 h-fit sticky top-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedDoc.title}</h2>
                  <div className="flex items-center gap-3 mt-2 text-sm text-surface-500">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-surface-800/60 text-surface-400 border border-surface-700/30">
                      {capitalize(selectedDoc.category)}
                    </span>
                    <span>{formatDateTime(selectedDoc.created_at)}</span>
                  </div>
                </div>
                <button onClick={() => setSelectedDoc(null)} className="p-1.5 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-sm text-surface-300 leading-relaxed whitespace-pre-wrap">{selectedDoc.content}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Upload modal */}
      <AnimatePresence>
        {showUpload && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6" onClick={() => setShowUpload(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg card p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-white">Add Document</h2>
                <button onClick={() => setShowUpload(false)} className="p-1.5 rounded-lg text-surface-500 hover:bg-surface-800 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="label">Title</label>
                  <input value={newDoc.title} onChange={(e) => setNewDoc(p => ({ ...p, title: e.target.value }))} className="input" placeholder="Document title" required />
                </div>
                <div>
                  <label className="label">Category</label>
                  <select value={newDoc.category} onChange={(e) => setNewDoc(p => ({ ...p, category: e.target.value }))} className="input">
                    {CATEGORIES.filter(c => c !== 'all').map(c => (
                      <option key={c} value={c}>{capitalize(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Content</label>
                  <textarea value={newDoc.content} onChange={(e) => setNewDoc(p => ({ ...p, content: e.target.value }))} className="input min-h-[180px] resize-none" placeholder="Document content..." required />
                </div>
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setShowUpload(false)} className="btn-secondary">Cancel</button>
                  <button type="submit" className="btn-primary"><Upload className="w-4 h-4" /> Add</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
