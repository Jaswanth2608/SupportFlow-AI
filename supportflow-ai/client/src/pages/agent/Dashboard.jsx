import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Ticket, Clock, CheckCircle2, AlertTriangle, ArrowRight, Bot, Brain, Zap } from 'lucide-react';
import MetricCard from '../../components/MetricCard';
import { useTickets } from '../../hooks/useTickets';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge, PriorityBadge, ConfidenceBadge } from '../../components/StatusBadge';
import { TicketListSkeleton } from '../../components/Skeleton';

export default function AgentDashboard() {
  const { user } = useAuth();
  const { tickets, loading } = useTickets();

  const totalTickets = tickets.length;
  const openTickets = tickets.filter(t => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_for_customer').length;
  const resolvedTickets = tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const escalatedTickets = tickets.filter(t => t.status === 'escalated').length;
  const aiProcessed = tickets.filter(t => t.ai_confidence != null).length;
  const aiRate = totalTickets > 0 ? Math.round((aiProcessed / totalTickets) * 100) : 0;
  const recentTickets = tickets.slice(0, 8);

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
            Agent Command Center
          </h1>
          <p className="text-sm text-surface-400">
            Welcome back, <span className="text-surface-300">{user?.name || 'Agent'}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-400 font-medium">AI Active</span>
          </div>
          <Link to="/tickets" className="btn-primary text-sm">
            <Ticket className="w-4 h-4" />
            View Queue
          </Link>
        </div>
      </motion.div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard icon={Ticket} label="Total Tickets" value={totalTickets} color="brand" delay={0} />
        <MetricCard icon={Clock} label="Open" value={openTickets} color="amber" delay={0.05} />
        <MetricCard icon={CheckCircle2} label="Resolved" value={resolvedTickets} color="emerald" delay={0.1} />
        <MetricCard icon={AlertTriangle} label="Escalated" value={escalatedTickets} color="red" delay={0.15} />
      </div>

      {/* AI Stats + Recent */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* AI Performance */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card p-5"
        >
          <div className="flex items-center gap-2 mb-6">
            <Brain className="w-5 h-5 text-brand-400" />
            <h3 className="text-sm font-semibold text-white">AI Performance</h3>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-surface-400">AI Processed</span>
                <span className="text-sm font-bold text-white">{aiProcessed}/{totalTickets}</span>
              </div>
              <div className="h-2 rounded-full bg-surface-800 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${aiRate}%` }}
                  transition={{ duration: 1, delay: 0.5 }}
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent"
                />
              </div>
            </div>
            <div className="pt-4 border-t border-surface-800/60">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-surface-400">Automation Rate</span>
              </div>
              <p className="text-2xl font-bold text-white">{aiRate}%</p>
            </div>
          </div>
        </motion.div>

        {/* Recent Tickets */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2 card p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Ticket Queue</h3>
            <Link to="/tickets" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 transition-colors">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <TicketListSkeleton rows={4} />
          ) : recentTickets.length === 0 ? (
            <div className="text-center py-8">
              <Bot className="w-8 h-8 mx-auto mb-2 text-surface-600" />
              <p className="text-surface-400 text-sm">No tickets in queue</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentTickets.map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/tickets/${ticket.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/30 border border-surface-700/30 hover:border-surface-600/50 transition-all group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-200 truncate group-hover:text-white transition-colors">
                      {ticket.subject}
                    </p>
                    <p className="text-xs text-surface-500 mt-0.5">
                      {ticket.profiles?.name || 'Customer'} · {ticket.assigned_agent ? (ticket.assigned_agent_profile?.name || 'Assigned') : 'Unassigned'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={ticket.status} />
                    <ConfidenceBadge confidence={ticket.ai_confidence} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
