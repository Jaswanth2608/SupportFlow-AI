import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, User, Tag } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { StatusBadge, PriorityBadge } from '../../components/StatusBadge';
import ConversationThread from '../../components/ConversationThread';
import MessageComposer from '../../components/MessageComposer';
import { useTicket } from '../../hooks/useTickets';
import { useAuth } from '../../context/AuthContext';
import { actorPayload, formatDateTime, capitalize } from '../../utils/helpers';
import { api } from '../../services/api';
import FeedbackCard from '../../components/FeedbackCard';

export default function TicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ticket, loading, setTicket } = useTicket(id);

  if (loading) {
    return <div className="p-6 lg:p-8 max-w-5xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Loading ticket...</div></div>;
  }

  if (!ticket) {
    return <div className="p-6 lg:p-8 max-w-5xl mx-auto"><div className="text-center py-20 text-surface-500 text-sm">Ticket not found</div></div>;
  }

  const actor = actorPayload({ ...user, role: 'customer' });
  const summary = ticket.ai_analysis?.summary || ticket.ai_summary;

  return (
    <div className="p-5 lg:p-6 max-w-5xl mx-auto">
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
            </div>
            <p className="text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
            <div className="mt-4 pt-4 border-t border-surface-800/60 flex items-center gap-6 text-sm text-surface-500">
              <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Created {formatDateTime(ticket.created_at)}</span>
              <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> {capitalize(ticket.category)}</span>
              {ticket.profiles && <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> {ticket.profiles.name}</span>}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-5">
            <h3 className="font-semibold text-white mb-3 text-sm">Conversation</h3>
            <ConversationThread messages={ticket.messages} viewerRole="customer" />
            <MessageComposer
              disabled={ticket.status === 'closed'}
              placeholder="Reply to support..."
              onSend={(content) => api.tickets.sendMessage(id, { ...actor, content }).then(setTicket)}
            />
          </motion.div>
        </div>

        <div className="space-y-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card p-5">
            <h3 className="font-semibold text-white text-sm mb-4">Ticket Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center gap-3"><span className="text-surface-500">Status</span><StatusBadge status={ticket.status} /></div>
              <div className="flex justify-between"><span className="text-surface-500">Priority</span><PriorityBadge priority={ticket.priority} /></div>
              <div className="flex justify-between"><span className="text-surface-500">Category</span><span className="font-medium text-surface-200">{capitalize(ticket.category)}</span></div>
              {ticket.assigned_agent_profile ? (
                <div className="flex justify-between"><span className="text-surface-500">Assigned to</span><span className="font-medium text-surface-200">{ticket.assigned_agent_profile.name}</span></div>
              ) : (
                <div className="flex justify-between"><span className="text-surface-500">Assigned to</span><span className="font-medium text-surface-400">Unassigned</span></div>
              )}
            </div>
          </motion.div>

          {(ticket.resolution_note || ticket.status === 'resolved' || ticket.status === 'closed') && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
              <h3 className="font-semibold text-white text-sm mb-3">Resolution</h3>
              {ticket.resolution_note ? (
                <p className="text-sm text-surface-300 whitespace-pre-wrap">{ticket.resolution_note}</p>
              ) : (
                <p className="text-sm text-surface-500">This ticket has been {ticket.status.replace(/_/g, ' ')}.</p>
              )}
              {ticket.resolved_at && (
                <p className="text-xs text-surface-600 mt-2">Resolved {formatDateTime(ticket.resolved_at)}</p>
              )}
            </motion.div>
          )}

          {(ticket.status === 'resolved' || ticket.status === 'closed') && (
            <FeedbackCard
              ticketId={id}
              existing={ticket.feedback}
              onSubmitted={(feedback) => setTicket((current) => ({ ...current, feedback }))}
            />
          )}

          {summary && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
              <h3 className="font-semibold text-white text-sm mb-3">AI Summary</h3>
              <p className="text-sm text-surface-400 leading-relaxed">{summary}</p>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
