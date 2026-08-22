import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Ticket, Clock, CheckCircle2, Plus, ArrowRight, Bot } from 'lucide-react';
import MetricCard from '../../components/MetricCard';
import { useTickets } from '../../hooks/useTickets';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../utils/helpers';
import { StatusBadge, PriorityBadge } from '../../components/StatusBadge';
import { TicketListSkeleton } from '../../components/Skeleton';
import EmptyState from '../../components/EmptyState';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const { tickets, loading } = useTickets();

  const totalTickets = tickets.length;
  const openTickets = tickets.filter(t => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_for_customer').length;
  const resolvedTickets = tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const recentTickets = tickets.slice(0, 5);

  return (
    <div className="p-5 lg:p-6 space-y-5">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-xl font-bold text-white mb-0.5">
            Welcome back, <span className="text-gradient">{user?.name || 'there'}</span>
          </h1>
          <p className="text-sm text-surface-400">Here's an overview of your support activity</p>
        </div>
        <Link to="/tickets/new" className="btn-primary">
          <Plus className="w-4 h-4" />
          New Ticket
        </Link>
      </motion.div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard icon={Ticket} label="Total Tickets" value={totalTickets} color="brand" delay={0} />
        <MetricCard icon={Clock} label="Open Tickets" value={openTickets} color="amber" delay={0.1} />
        <MetricCard icon={CheckCircle2} label="Resolved" value={resolvedTickets} color="emerald" delay={0.2} />
      </div>

      {/* Recent Tickets */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
          <Link to="/tickets" className="text-sm text-brand-400 hover:text-brand-300 flex items-center gap-1 transition-colors">
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <TicketListSkeleton rows={4} />
        ) : recentTickets.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="No tickets yet"
            description="Create a ticket and the AI investigation pipeline can help resolve it."
            action={
              <Link to="/tickets/new" className="btn-primary text-sm">
                <Plus className="w-4 h-4" /> Create your first ticket
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {recentTickets.map((ticket, i) => (
              <Link
                key={ticket.id}
                to={`/tickets/${ticket.id}`}
                className="card p-3.5 flex items-center gap-3 hover:border-brand-500/25 hover:-translate-y-px transition-all group"
              >
                <div className="p-2 rounded-xl bg-brand-500/10 border border-brand-500/20 shrink-0 group-hover:scale-110 transition-transform">
                  <Ticket className="w-4 h-4 text-brand-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate">{ticket.subject}</p>
                  <p className="text-xs text-surface-500 mt-0.5">{formatDateTime(ticket.created_at)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
