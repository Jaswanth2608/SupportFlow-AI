import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, User, Tag, Bot } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { StatusBadge, PriorityBadge, ConfidenceBadge } from '../../components/StatusBadge';
import AIAnalysisPanel from '../../components/AIAnalysisPanel';
import ConversationThread from '../../components/ConversationThread';
import MessageComposer from '../../components/MessageComposer';
import AgentActionsPanel from '../../components/AgentActionsPanel';
import ActivityTimeline from '../../components/ActivityTimeline';
import EscalateDialog from '../../components/EscalateDialog';
import RecommendedActionCard from '../../components/RecommendedActionCard';
import { useTicket } from '../../hooks/useTickets';
import { useAuth } from '../../context/AuthContext';
import { actorPayload, formatDateTime, capitalize } from '../../utils/helpers';
import { ticketAssignment } from '../../utils/assignment';
import { TICKET_STATUSES } from '../../utils/constants';
import { api } from '../../services/api';

export default function AgentTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ticket, loading, setTicket } = useTicket(id);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [statusError, setStatusError] = useState('');

  const actor = actorPayload(user);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const result = await api.tickets.analyze(id);
      if (result?.previousAnalysis) {
        setAnalysisError('AI re-analysis failed. Showing the previous analysis.');
      } else if (result?.success === false && !result?.previousAnalysis) {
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

  const applyTicket = (updated) => {
    if (updated) setTicket(updated);
  };

  const handleStatusChange = async (status) => {
    setStatusError('');
    try {
      applyTicket(await api.tickets.updateStatus(id, { ...actor, status }));
    } catch (err) {
      setStatusError(err.message || 'Status update failed');
    }
  };

  if (loading) {
    return <div className="p-6 lg:p-8 max-w-7xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Loading ticket...</div></div>;
  }

  if (!ticket) {
    return <div className="p-6 lg:p-8 max-w-7xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Ticket not found</div></div>;
  }

  const escalateDefaults = {
    team: ticket.ai_analysis?.escalation?.assignedTeam,
    reason: ticket.ai_analysis?.escalation?.reason || ticket.ai_analysis?.escalationReasons?.[0],
    level: ticket.ai_analysis?.escalation?.escalationLevel,
  };

  const assignment = ticketAssignment(ticket, user?.id);
  const canAct = assignment.state === 'mine';
  const unassigned = assignment.state === 'unassigned';

  return (
    <div className="p-5 lg:p-6 max-w-7xl mx-auto">
      <PageHeader
        title={ticket.subject}
        subtitle={`Ticket #${ticket.id?.slice(0, 8)}`}
        actions={<button onClick={() => navigate(-1)} className="btn-ghost"><ArrowLeft className="w-4 h-4" /> Back</button>}
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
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
              <span className="flex items-center gap-1.5"><Bot className="w-3.5 h-3.5" /> {assignment.label}</span>
            </div>
          </motion.div>

          {analysisError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3 text-sm text-amber-300">
              {analysisError}
            </div>
          )}

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="intel-shell">
            <AIAnalysisPanel
              analysis={ticket.ai_analysis}
              confidence={ticket.ai_confidence}
              summary={ticket.ai_summary}
              resolution={ticket.ai_resolution}
              onAnalyze={handleAnalyze}
              loading={analyzing}
              error={analysisError}
              canAnalyze={canAct}
            />
          </motion.div>

          {canAct && (
          <RecommendedActionCard
            analysis={ticket.ai_analysis}
            onApply={(payload) => api.tickets.applyRecommendation(id, { ...actor, ...payload }).then(applyTicket)}
            onEscalate={() => setEscalateOpen(true)}
          />
          )}

          <AgentActionsPanel
            status={ticket.status}
            canAct={canAct}
            unassigned={unassigned}
            onStart={() => api.tickets.startWorking(id, actor).then(applyTicket)}
            onRequestInfo={(message) => api.tickets.requestInfo(id, { ...actor, content: message }).then(applyTicket)}
            onResolve={(note) => api.tickets.resolve(id, { ...actor, resolution_note: note }).then(applyTicket)}
            onClose={() => api.tickets.close(id, actor).then(applyTicket)}
            onEscalate={() => setEscalateOpen(true)}
          />

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
            <h3 className="font-semibold text-white mb-3 text-sm">Conversation</h3>
            <ConversationThread messages={ticket.messages} viewerRole="agent" />
            <MessageComposer
              disabled={ticket.status === 'closed' || !canAct}
              placeholder={canAct ? 'Reply to the customer...' : 'Only the assigned agent can reply'}
              onSend={(content) => api.tickets.sendMessage(id, { ...actor, content }).then(applyTicket)}
            />
          </motion.div>

          <ActivityTimeline activity={ticket.activity} createdAt={ticket.created_at} />
        </div>

        <div className="space-y-3">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5 space-y-4">
            <h3 className="font-semibold text-white text-sm">Status</h3>
            {statusError && <p className="text-xs text-red-400">{statusError}</p>}
            <select
              value={ticket.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              disabled={!canAct}
              className="input text-sm"
            >
              {Object.values(TICKET_STATUSES).map((s) => (
                <option key={s} value={s}>{capitalize(s.replace(/_/g, ' '))}</option>
              ))}
            </select>
            {ticket.resolution_note && (
              <div>
                <p className="text-xs uppercase tracking-wider text-surface-500 mb-1">Resolution</p>
                <p className="text-sm text-surface-300 whitespace-pre-wrap">{ticket.resolution_note}</p>
              </div>
            )}
            {ticket.escalation?.active && (
              <div>
                <p className="text-xs uppercase tracking-wider text-surface-500 mb-1">Escalation</p>
                <p className="text-sm text-surface-300">{ticket.escalation.team}</p>
                <p className="text-xs text-surface-500 mt-1">{ticket.escalation.reason}</p>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      <EscalateDialog
        open={escalateOpen}
        defaults={escalateDefaults}
        onClose={() => setEscalateOpen(false)}
        onConfirm={(payload) => api.tickets.escalate(id, { ...actor, ...payload }).then(applyTicket)}
      />
    </div>
  );
}
