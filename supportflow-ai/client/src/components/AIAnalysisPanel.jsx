import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, Tag, AlertTriangle, Search,
  Loader2, RefreshCw, ChevronDown,
  Brain, Sparkles, Target, MessageSquare,
} from 'lucide-react';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { capitalize } from '../utils/helpers';
import InvestigationSequence from './InvestigationSequence';

export default function AIAnalysisPanel({
  analysis,
  confidence,
  summary,
  resolution,
  onAnalyze,
  loading = false,
  compact = false,
  error = null,
  canAnalyze = true,
}) {
  const [expandedSections, setExpandedSections] = useState({});
  const [holdSequence, setHoldSequence] = useState(false);

  const toggleSection = (key) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hasAnalysis = analysis && analysis.implemented;

  useEffect(() => {
    if (loading) {
      setHoldSequence(false);
      return undefined;
    }
    if (hasAnalysis) {
      setHoldSequence(true);
      const t = setTimeout(() => setHoldSequence(false), 650);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [loading, hasAnalysis]);

  const showSequence = loading || holdSequence;
  const showFailure = !loading && !holdSequence && Boolean(error) && !hasAnalysis;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-brand-500/10 border border-brand-500/20">
            <Brain className="w-4 h-4 text-brand-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">AI Investigation</h3>
          {hasAnalysis && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] text-emerald-400 font-medium">Active</span>
            </span>
          )}
        </div>
        {canAnalyze && (
        <button
          type="button"
          onClick={onAnalyze}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl
            bg-brand-600 text-white hover:bg-brand-500
            disabled:opacity-50 disabled:cursor-not-allowed
            transition-all duration-200 shadow-lg shadow-brand-600/20 shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {hasAnalysis ? 'Re-analyze with AI' : 'Analyze with AI'}
        </button>
        )}
      </div>

      {!hasAnalysis && !loading && !showFailure && (
        <div className="rounded-2xl border border-dashed border-brand-500/25 bg-surface-900/40 p-6 text-center">
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
            className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center"
          >
            <Bot className="w-6 h-6 text-brand-400" />
          </motion.div>
          <p className="text-sm text-surface-300 mb-1">No analysis yet</p>
          {canAnalyze ? (
            <>
              <p className="text-xs text-surface-500 mb-4">Run an investigation without changing ticket status.</p>
              <button
                type="button"
                onClick={onAnalyze}
                disabled={loading}
                className="btn-primary text-sm mx-auto"
              >
                <Sparkles className="w-4 h-4" />
                Analyze with AI
              </button>
            </>
          ) : (
            <p className="text-xs text-surface-500">Start working on this ticket to run AI analysis.</p>
          )}
        </div>
      )}

      {showSequence && (
        <InvestigationSequence
          loading={loading}
          success={hasAnalysis && !loading}
          failed={false}
        />
      )}

      {showFailure && (
        <div className="space-y-3">
          <InvestigationSequence loading={false} success={false} failed />
          {canAnalyze && (
            <button type="button" onClick={onAnalyze} className="btn-secondary text-sm">
              <RefreshCw className="w-4 h-4" />
              Retry Analyze with AI
            </button>
          )}
        </div>
      )}

      {hasAnalysis && !showSequence && (
        <div className="space-y-3">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-brand-500/25 bg-gradient-to-br from-brand-600/15 via-surface-900/70 to-surface-950/40 p-4"
          >
            <div className="flex items-start gap-4">
              <ConfidenceRing confidence={confidence ?? analysis.overallConfidence} />
              <motion.div
                className="min-w-0 flex-1"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
              >
                <p className="text-[10px] uppercase tracking-wider text-brand-400 font-medium mb-1">Investigation result</p>
                <p className="text-sm text-white font-medium leading-relaxed">{analysis.summary}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {['category', 'priority', 'sentiment'].map((key, i) => (
                    <motion.span
                      key={key}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.18 + i * 0.08 }}
                    >
                      {key === 'category' && <span className="badge-info">{capitalize(analysis.detectedCategory)}</span>}
                      {key === 'priority' && <PriorityBadge priority={analysis.detectedPriority} />}
                      {key === 'sentiment' && (
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                          analysis.sentiment?.label === 'negative' ? 'text-red-400 border-red-500/20 bg-red-500/10' :
                          analysis.sentiment?.label === 'positive' ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10' :
                          'text-surface-300 border-surface-600/40 bg-surface-800/60'
                        }`}>
                          {capitalize(analysis.sentiment?.label || 'neutral')}
                        </span>
                      )}
                    </motion.span>
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>

          <AnalysisSection
            icon={Tag}
            title="Classification"
            expanded={expandedSections.classification !== false}
            onToggle={() => toggleSection('classification')}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-surface-500 uppercase tracking-wider">Category</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-surface-200">{capitalize(analysis.detectedCategory)}</span>
                  <span className="text-xs text-surface-500">({Math.round(analysis.categoryConfidence * 100)}%)</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-surface-500 uppercase tracking-wider">Priority</span>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={analysis.detectedPriority} />
                  <span className="text-xs text-surface-500">({Math.round(analysis.priorityConfidence * 100)}%)</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-surface-500 uppercase tracking-wider">Sentiment</span>
                <span className={`text-sm font-medium ${
                  analysis.sentiment?.label === 'negative' ? 'text-red-400' :
                  analysis.sentiment?.label === 'positive' ? 'text-emerald-400' :
                  'text-surface-300'
                }`}>
                  {capitalize(analysis.sentiment?.label || 'neutral')}
                  {analysis.sentiment?.score != null && (
                    <span className="text-xs text-surface-500 ml-1">
                      ({analysis.sentiment.score.toFixed(2)})
                    </span>
                  )}
                </span>
              </div>
            </div>
          </AnalysisSection>

          <AnalysisSection
            icon={Sparkles}
            title="Recommended Resolution"
            expanded={expandedSections.resolution !== false}
            onToggle={() => toggleSection('resolution')}
          >
            <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/15">
              <p className="text-sm text-emerald-300 leading-relaxed">{analysis.resolution}</p>
            </div>
          </AnalysisSection>

          {!compact && (
            <AnalysisSection
              icon={MessageSquare}
              title="Suggested Response"
              expanded={expandedSections.response !== false}
              onToggle={() => toggleSection('response')}
            >
              <div className="p-3 rounded-xl bg-brand-500/5 border border-brand-500/15">
                <p className="text-sm text-brand-200 leading-relaxed">{analysis.suggestedResponse}</p>
              </div>
            </AnalysisSection>
          )}

          {!compact && analysis.knowledge && analysis.knowledge.totalResults > 0 && (
            <AnalysisSection
              icon={Search}
              title="Knowledge Intelligence"
              badge={`${analysis.knowledge.totalResults} found`}
              expanded={expandedSections.knowledge}
              onToggle={() => toggleSection('knowledge')}
            >
              <div className="space-y-2">
                {analysis.knowledge.documents.map((doc, i) => (
                  <div key={doc.documentId || i} className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-surface-200 truncate">{doc.title}</span>
                      <span className="text-xs text-brand-400 font-mono shrink-0 ml-2">
                        {Math.round(doc.relevanceScore * 100)}%
                      </span>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-surface-700/50 text-surface-400 border border-surface-600/30">
                      {capitalize(doc.category)}
                    </span>
                  </div>
                ))}
              </div>
            </AnalysisSection>
          )}

          {!compact && analysis.history && (
            <AnalysisSection
              icon={Target}
              title="Similar Resolved Cases"
              badge={analysis.history.totalResults > 0 ? `${analysis.history.totalResults} found` : undefined}
              expanded={expandedSections.history}
              onToggle={() => toggleSection('history')}
            >
              {analysis.history.totalResults > 0 ? (
                <div className="space-y-2">
                  {analysis.history.similarTickets.map((ticket, i) => (
                    <div key={ticket.ticketId || i} className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-medium text-surface-200 truncate">{ticket.subject}</span>
                        <SimilarityBadge score={ticket.similarity} />
                      </div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <StatusBadge status={ticket.status} />
                        <PriorityBadge priority={ticket.priority} />
                        <span className="text-[10px] text-surface-500">{capitalize(ticket.category)}</span>
                      </div>
                      {ticket.summary && (
                        <p className="text-xs text-surface-500 leading-relaxed line-clamp-2">{ticket.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-surface-500 text-center py-4">No similar resolved tickets found.</p>
              )}
            </AnalysisSection>
          )}

          {analysis.shouldEscalate && (
            <AnalysisSection
              icon={AlertTriangle}
              title="Escalation Required"
              expanded={expandedSections.escalation !== false}
              onToggle={() => toggleSection('escalation')}
              accent="red"
            >
              <div className="space-y-3">
                {analysis.escalation && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-surface-500 uppercase tracking-wider">Level</span>
                    <span className="text-sm font-semibold text-red-400">{analysis.escalation.escalationLevel}</span>
                  </div>
                )}
                {analysis.escalation && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-surface-500 uppercase tracking-wider">Team</span>
                    <span className="text-sm font-medium text-surface-200">{analysis.escalation.assignedTeam}</span>
                  </div>
                )}
                {analysis.escalationReasons && analysis.escalationReasons.length > 0 && (
                  <div>
                    <span className="text-[10px] font-medium text-surface-500 uppercase tracking-wider">Reasons</span>
                    <ul className="mt-2 space-y-1">
                      {analysis.escalationReasons.map((reason, i) => (
                        <li key={i} className="text-sm text-surface-400 flex items-start gap-2">
                          <span className="text-red-400 mt-1 text-xs">●</span>
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </AnalysisSection>
          )}

          {!compact && (
            <AnalysisSection
              icon={Bot}
              title="AI Reasoning"
              expanded={expandedSections.reasoning}
              onToggle={() => toggleSection('reasoning')}
            >
              <p className="text-surface-400 leading-relaxed whitespace-pre-line font-mono text-xs">{analysis.reasoning}</p>
            </AnalysisSection>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Confidence Ring ──────────────────────────────────────── */
function ConfidenceRing({ confidence }) {
  const pct = confidence != null ? Math.round(confidence * 100) : 0;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const color = pct >= 80 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#f87171';

  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="4" />
        <motion.circle
          cx="40" cy="40" r={radius} fill="none" stroke={color} strokeWidth="4"
          strokeDasharray={circumference}
          strokeLinecap="round"
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-lg font-bold text-white tabular-nums">{pct}%</span>
      </div>
    </div>
  );
}

/* ── Similarity Badge ─────────────────────────────────────── */
function SimilarityBadge({ score }) {
  const pct = Math.round(score * 100);
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-brand-500/10 text-brand-400 border border-brand-500/20">
      <svg className="w-2.5 h-2.5" viewBox="0 0 10 10">
        <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
        <circle
          cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.5"
          strokeDasharray={`${(pct / 100) * 25.1} 25.1`}
          strokeLinecap="round"
          transform="rotate(-90 5 5)"
        />
      </svg>
      {pct}% similar
    </span>
  );
}

/* ── Collapsible Section ──────────────────────────────────── */
function AnalysisSection({ icon: Icon, title, badge, expanded, onToggle, accent, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border overflow-hidden transition-colors ${
        accent === 'red'
          ? 'border-red-500/20 bg-red-500/5'
          : 'border-surface-800/60 bg-surface-900/40'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-800/30 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <Icon className={`w-4 h-4 ${accent === 'red' ? 'text-red-400' : 'text-brand-400'}`} />
          <span className="text-sm font-medium text-surface-200">{title}</span>
          {badge && (
            <span className="text-[10px] bg-surface-800 text-surface-400 px-2 py-0.5 rounded-full border border-surface-700/50 font-medium">
              {badge}
            </span>
          )}
        </div>
        <motion.div
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown className="w-4 h-4 text-surface-500" />
        </motion.div>
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
