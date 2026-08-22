import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Ticket, CheckCircle2, AlertTriangle, Clock, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import MetricCard from '../components/MetricCard';
import Skeleton from '../components/Skeleton';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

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
  const escalatedTickets = data.escalatedTickets || 0;
  const resolutionRate = totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 0;
  const aiResolutionRate = data.aiResolutionRate || 0;
  const escalationRate = totalTickets > 0 ? Math.round((escalatedTickets / totalTickets) * 100) : 0;

  return (
    <div className="p-6 lg:p-8 space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-white mb-1">Analytics</h1>
        <p className="text-sm text-surface-400">Performance metrics and insights</p>
      </motion.div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard icon={Ticket} label="Total Tickets" value={totalTickets} color="brand" delay={0} />
        <MetricCard icon={CheckCircle2} label="Resolution Rate" value={`${resolutionRate}%`} color="emerald" delay={0.05} />
        <MetricCard icon={TrendingUp} label="AI Resolution Rate" value={`${aiResolutionRate}%`} color="purple" delay={0.1} />
        <MetricCard icon={AlertTriangle} label="Escalation Rate" value={`${escalationRate}%`} color="red" delay={0.15} />
        <MetricCard icon={Clock} label="Open Tickets" value={openTickets} color="amber" delay={0.2} />
        <MetricCard icon={CheckCircle2} label="Resolved" value={resolvedTickets} color="emerald" delay={0.25} />
      </div>

      {/* Category breakdown */}
      {data.byCategory && Object.keys(data.byCategory).length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Tickets by Category</h3>
          <div className="space-y-3">
            {Object.entries(data.byCategory).map(([cat, count]) => {
              const pct = totalTickets > 0 ? Math.round((count / totalTickets) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-surface-400 capitalize">{cat.replace(/_/g, ' ')}</span>
                    <span className="text-xs text-surface-300 font-mono">{count} ({pct}%)</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-800 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.8, delay: 0.5 }}
                      className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Priority breakdown */}
      {data.byPriority && Object.keys(data.byPriority).length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Tickets by Priority</h3>
          <div className="grid grid-cols-4 gap-4">
            {Object.entries(data.byPriority).map(([priority, count]) => {
              const colorMap = {
                low: 'text-surface-400 bg-surface-500/10 border-surface-500/20',
                medium: 'text-brand-400 bg-brand-500/10 border-brand-500/20',
                high: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
                urgent: 'text-red-400 bg-red-500/10 border-red-500/20',
              };
              return (
                <div key={priority} className={`p-4 rounded-xl border text-center ${colorMap[priority] || colorMap.medium}`}>
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-xs mt-1 capitalize">{priority}</p>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}
