import { cn } from '../utils/helpers';

export function StatusBadge({ status }) {
  const colorMap = {
    open: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
    in_progress: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    waiting_for_customer: 'bg-violet-500/15 text-violet-400 border-violet-500/20',
    resolved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    escalated: 'bg-red-500/15 text-red-400 border-red-500/20',
    closed: 'bg-surface-500/15 text-surface-400 border-surface-500/20',
  };

  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors duration-300',
      colorMap[status] || 'bg-surface-500/15 text-surface-400 border-surface-500/20'
    )}>
      <span className={cn(
        'w-1.5 h-1.5 rounded-full',
        status === 'open' && 'bg-blue-400',
        status === 'in_progress' && 'bg-amber-400',
        status === 'waiting_for_customer' && 'bg-violet-400',
        status === 'resolved' && 'bg-emerald-400',
        status === 'escalated' && 'bg-red-400',
        status === 'closed' && 'bg-surface-400',
      )} />
      {status?.replace(/_/g, ' ')}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const colorMap = {
    low: 'bg-surface-500/15 text-surface-400 border-surface-500/20',
    medium: 'bg-brand-500/15 text-brand-400 border-brand-500/20',
    high: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
    urgent: 'bg-red-500/15 text-red-400 border-red-500/20',
  };

  return (
    <span className={cn(
      'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border',
      colorMap[priority] || 'bg-surface-500/15 text-surface-400 border-surface-500/20'
    )}>
      {priority}
    </span>
  );
}

export function ConfidenceBadge({ confidence }) {
  if (confidence == null) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-surface-500/15 text-surface-400 border border-surface-500/20">
        <span className="w-1.5 h-1.5 rounded-full bg-surface-500" />
        Pending
      </span>
    );
  }
  const pct = Math.round(confidence * 100);
  const color = pct >= 80
    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20'
    : pct >= 50
    ? 'bg-amber-500/15 text-amber-400 border-amber-500/20'
    : 'bg-red-500/15 text-red-400 border-red-500/20';

  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border', color)}>
      <svg className="w-3 h-3" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.2" />
        <circle
          cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2"
          strokeDasharray={`${(pct / 100) * 37.7} 37.7`}
          strokeLinecap="round"
          transform="rotate(-90 8 8)"
        />
      </svg>
      {pct}%
    </span>
  );
}
