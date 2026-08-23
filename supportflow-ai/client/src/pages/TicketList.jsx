import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Plus, Ticket, Bot } from 'lucide-react';
import { useTickets } from '../hooks/useTickets';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, capitalize } from '../utils/helpers';
import { ticketAssignment } from '../utils/assignment';
import { StatusBadge, PriorityBadge, ConfidenceBadge } from '../components/StatusBadge';
import { TICKET_CATEGORIES, TICKET_STATUSES } from '../utils/constants';
import EmptyState from '../components/EmptyState';
import { TicketListSkeleton } from '../components/Skeleton';

export default function TicketList() {
  const { user } = useAuth();
  const isAgent = user?.role === 'agent' || user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('all');

  const filters = {};
  if (search) filters.search = search;
  if (status) filters.status = status;
  if (category) filters.category = category;

  const { tickets, loading } = useTickets(filters);
  const visibleTickets = isAgent
    ? tickets.filter((t) => {
      const state = ticketAssignment(t, user?.id).state;
      if (assignmentFilter === 'mine') return state === 'mine';
      if (assignmentFilter === 'unassigned') return state === 'unassigned';
      if (assignmentFilter === 'others') return state === 'other';
      return true;
    })
    : tickets;

  return (
    <div className="p-5 lg:p-6 space-y-5">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-xl font-bold text-white mb-0.5">Tickets</h1>
          <p className="text-sm text-surface-400">{visibleTickets.length} tickets found</p>
        </div>
        {isAgent && (
          <Link to="/tickets/new" className="btn-primary">
            <Plus className="w-4 h-4" /> New Ticket
          </Link>
        )}
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card p-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10 text-sm"
              placeholder="Search tickets..."
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input text-sm w-full sm:w-40">
            <option value="">All Status</option>
            {Object.values(TICKET_STATUSES).map(s => (
              <option key={s} value={s}>{capitalize(s.replace(/_/g, ' '))}</option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input text-sm w-full sm:w-40">
            <option value="">All Categories</option>
            {TICKET_CATEGORIES.map(c => (
              <option key={c} value={c}>{capitalize(c)}</option>
            ))}
          </select>
          {isAgent && (
            <select value={assignmentFilter} onChange={(e) => setAssignmentFilter(e.target.value)} className="input text-sm w-full sm:w-44">
              <option value="all">All assignment</option>
              <option value="unassigned">Unassigned</option>
              <option value="mine">My tickets</option>
              <option value="others">Assigned to others</option>
            </select>
          )}
        </div>
      </motion.div>

      {/* Ticket list */}
      {loading ? (
        <TicketListSkeleton />
      ) : visibleTickets.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No tickets found"
          description="Try a different search, or create a new ticket from the dashboard."
        />
      ) : (
        <div className="space-y-2">
          {visibleTickets.map((ticket, i) => (
            <motion.div
              key={ticket.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <Link
                to={`/tickets/${ticket.id}`}
                className="card p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 hover:border-brand-500/20 hover:-translate-y-px transition-all group block"
              >
                <div className="p-2 rounded-xl bg-brand-500/10 border border-brand-500/20 shrink-0 group-hover:scale-110 transition-transform">
                  <Ticket className="w-4 h-4 text-brand-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate group-hover:text-white transition-colors">
                    {ticket.subject}
                  </p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-surface-500">
                    <span>{ticket.profiles?.name || 'Customer'}</span>
                    <span>•</span>
                    <span>{ticketAssignment(ticket, user?.id).label}</span>
                    <span>•</span>
                    <span>{formatDateTime(ticket.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                  <ConfidenceBadge confidence={ticket.ai_confidence} />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
