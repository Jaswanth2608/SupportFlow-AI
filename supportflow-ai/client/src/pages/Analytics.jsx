import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Ticket,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Star,
  Users,
  Loader,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import MetricCard from '../components/MetricCard';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';

const CHART_TOOLTIP = {
  contentStyle: {
    background: '#0f172a',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    fontSize: 12,
  },
  labelStyle: { color: '#cbd5e1' },
  itemStyle: { color: '#e2e8f0' },
};

function DistributionBars({ title, data, emptyLabel }) {
  const entries = Object.entries(data || {});
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (!entries.length || total === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-white mb-2">{title}</h3>
        <p className="text-xs text-surface-500">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
      <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
      <div className="space-y-3">
        {entries.map(([label, count]) => {
          const pct = Math.round((count / total) * 100);
          return (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-surface-400 capitalize">{String(label).replace(/_/g, ' ')}</span>
                <span className="text-xs text-surface-300 font-mono">{count} ({pct}%)</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-800 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7 }}
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent"
                />
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

export default function Analytics() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const isStaff = user?.role === 'agent' || user?.role === 'admin';

  useEffect(() => {
    (async () => {
      try {
        const result = await api.analytics.get();
        setData(result);
      } catch {
        // API unavailable
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 space-y-6">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card p-5"><Skeleton className="h-16 w-full" /></div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 lg:p-8">
        <div className="text-center py-20 text-surface-500 text-sm">Analytics data unavailable</div>
      </div>
    );
  }

  const totalTickets = data.totalTickets || 0;
  const resolvedTickets = data.resolvedTickets || 0;
  const openTickets = data.openTickets || 0;
  const inProgressTickets = data.inProgressTickets || 0;
  const satisfaction = data.satisfaction || {};
  const avgRating = satisfaction.averageRating;
  const ratingChart = [1, 2, 3, 4, 5].map((star) => ({
    star: `${star}★`,
    count: satisfaction.distribution?.[star] || 0,
  }));
  const hasRatings = (satisfaction.totalResponses || 0) > 0;
  const workload = data.agentWorkload || [];

  return (
    <div className="p-5 lg:p-6 space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-xl font-bold text-white mb-0.5">Analytics</h1>
        <p className="text-sm text-surface-400">Live performance from your SupportFlow tickets</p>
      </motion.div>

      {totalTickets === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm font-medium text-white mb-1">No ticket data yet</p>
          <p className="text-xs text-surface-500">Metrics will appear as tickets move through the support workflow.</p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard icon={Ticket} label="Total Tickets" value={totalTickets} color="brand" delay={0} />
        <MetricCard icon={AlertTriangle} label="Open Tickets" value={openTickets} color="amber" delay={0.05} />
        <MetricCard icon={Loader} label="In Progress" value={inProgressTickets} color="cyan" delay={0.1} />
        <MetricCard icon={CheckCircle2} label="Resolved Tickets" value={resolvedTickets} color="emerald" delay={0.15} />
        <MetricCard icon={CheckCircle2} label="Resolution Rate" value={`${data.resolutionRate || 0}%`} color="emerald" delay={0.2} />
        <MetricCard
          icon={Clock}
          label="Average Resolution Time"
          value={data.averageResolutionTime || '—'}
          color="purple"
          delay={0.25}
        />
      </div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Customer Satisfaction</h3>
            <p className="text-xs text-surface-500 mt-1">
              {hasRatings
                ? `Based on ${satisfaction.totalResponses} response${satisfaction.totalResponses === 1 ? '' : 's'}`
                : 'Ratings appear after customers submit feedback on resolved tickets.'}
            </p>
          </div>
          {hasRatings && (
            <p className="text-2xl font-bold text-white flex items-center gap-2">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              {avgRating}
            </p>
          )}
        </div>
        {hasRatings ? (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ratingChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="star" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip {...CHART_TOOLTIP} />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-surface-500">No feedback responses yet.</p>
        )}
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-4">
        <DistributionBars
          title="Tickets by Category"
          data={data.byCategory}
          emptyLabel="Category breakdown will appear once tickets exist."
        />
        <DistributionBars
          title="Tickets by Priority"
          data={data.byPriority}
          emptyLabel="Priority breakdown will appear once tickets exist."
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <DistributionBars
          title="AI Sentiment"
          data={data.bySentiment}
          emptyLabel="Sentiment insights appear after tickets are analyzed with AI."
        />
        <DistributionBars
          title="AI Detected Category"
          data={data.byAiCategory}
          emptyLabel="AI category insights appear after analysis is stored on a ticket."
        />
      </div>

      {isStaff && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-6 overflow-x-auto">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-brand-400" />
            <h3 className="text-sm font-semibold text-white">Agent workload</h3>
          </div>
          {workload.length === 0 ? (
            <p className="text-xs text-surface-500">No assigned agent workload yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-surface-500">
                  <th className="pb-2 font-medium">Agent</th>
                  <th className="pb-2 font-medium">Assigned</th>
                  <th className="pb-2 font-medium">Open</th>
                  <th className="pb-2 font-medium">Resolved</th>
                  <th className="pb-2 font-medium">Avg resolution</th>
                </tr>
              </thead>
              <tbody>
                {workload.map((row) => (
                  <tr key={row.agentId} className="border-t border-white/5">
                    <td className="py-2.5 text-surface-200">{row.name}</td>
                    <td className="py-2.5 text-surface-300 font-mono">{row.assigned}</td>
                    <td className="py-2.5 text-amber-300 font-mono">{row.open}</td>
                    <td className="py-2.5 text-emerald-300 font-mono">{row.resolved}</td>
                    <td className="py-2.5 text-surface-400">{row.averageResolutionTime || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </motion.div>
      )}
    </div>
  );
}
