import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, User, Tag, Bot } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { StatusBadge, PriorityBadge, ConfidenceBadge } from '../../components/StatusBadge';
import AIAnalysisPanel from '../../components/AIAnalysisPanel';
import { useTicket } from '../../hooks/useTickets';
import { formatDateTime, capitalize } from '../../utils/helpers';
import { api } from '../../services/api';

export default function AgentTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { ticket, loading, setTicket } = useTicket(id);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const result = await api.tickets.analyze(id);
      if (result?.previousAnalysis) {
        // Previous analysis preserved — show error but keep existing data
        setAnalysisError('AI re-analysis failed. Showing the previous analysis.');
      } else if (result?.success === false && !result?.previousAnalysis) {
        // No previous analysis and Gemini failed
        setAnalysisError(result.message || 'AI analysis failed. Please try again later.');
      }
      if (result?.ticket) {
        setTicket(result.ticket);
      }
    } catch (err) {
      setAnalysisError(err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return <div className="p-6 lg:p-8 max-w-7xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Loading ticket...</div></div>;
  }

  if (!ticket) {
    return <div className="p-6 lg:p-8 max-w-7xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Ticket not found</div></div>;
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <PageHeader
        title={ticket.subject}
        subtitle={`Ticket #${ticket.id?.slice(0, 8)}`}
        actions={<button onClick={() => navigate(-1)} className="btn-ghost"><ArrowLeft className="w-4 h-4" /> Back</button>}
      />

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
            <div className="flex items-center gap-3 mb-4">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <ConfidenceBadge confidence={ticket.ai_confidence} />
            </div>
            <p className="text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
            <div className="mt-4 pt-4 border-t border-surface-800/60 flex flex-wrap items-center gap-4 text-sm text-surface-500">
              <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {formatDateTime(ticket.created_at)}</span>
              <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> {capitalize(ticket.category)}</span>
              <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> {ticket.profiles?.name || 'Unknown customer'}</span>
              {ticket.assigned_agent_profile && (
                <span className="flex items-center gap-1.5"><Bot className="w-3.5 h-3.5" /> Assigned: {ticket.assigned_agent_profile.name}</span>
              )}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-6">
            <h3 className="font-semibold text-white mb-4">Conversation</h3>
            {ticket.messages && ticket.messages.length > 0 ? (
              <div className="space-y-4">
                {ticket.messages.map((msg) => (
                  <div key={msg.id} className="flex gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      msg.sender_type === 'ai' ? 'bg-brand-500/10 border border-brand-500/20' : 'bg-surface-800 border border-surface-700/50'
                    }`}>
                      {msg.sender_type === 'ai' ? (
                        <Bot className="w-4 h-4 text-brand-400" />
                      ) : (
                        <User className="w-4 h-4 text-surface-400" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-surface-200">
                          {msg.sender_type === 'ai' ? 'AI Assistant' : msg.sender_type === 'agent' ? 'Agent' : 'Customer'}
                        </span>
                        <span className="text-xs text-surface-600">{formatDateTime(msg.created_at)}</span>
                      </div>
                      <p className="text-sm text-surface-400">{msg.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-surface-500 text-center py-6">No messages yet.</p>
            )}
          </motion.div>
        </div>

        {/* Sidebar */}
        <div className="space-y-3">
          {analysisError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3 text-sm text-amber-300">
              {analysisError}
            </div>
          )}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <AIAnalysisPanel
              analysis={ticket.ai_analysis}
              confidence={ticket.ai_confidence}
              summary={ticket.ai_summary}
              resolution={ticket.ai_resolution}
              onAnalyze={handleAnalyze}
              loading={analyzing}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
