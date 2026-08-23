import {
  PlusCircle, RefreshCw, Bot, Sparkles, MessageSquare,
  Headset, AlertTriangle, CheckCircle2, XCircle, Play,
} from 'lucide-react';
import { formatDateTime } from '../utils/helpers';

const ICONS = {
  ticket_created: PlusCircle,
  status_changed: RefreshCw,
  ai_analysis_completed: Bot,
  recommendation_applied: Sparkles,
  agent_reply: Headset,
  customer_reply: MessageSquare,
  ticket_escalated: AlertTriangle,
  ticket_resolved: CheckCircle2,
  ticket_closed: XCircle,
  work_started: Play,
};

const LABELS = {
  ticket_created: 'Ticket created',
  status_changed: 'Status changed',
  ai_analysis_completed: 'AI analysis completed',
  recommendation_applied: 'AI recommendation applied',
  agent_reply: 'Agent reply sent',
  customer_reply: 'Customer reply sent',
  ticket_escalated: 'Ticket escalated',
  ticket_resolved: 'Ticket resolved',
  ticket_closed: 'Ticket closed',
  work_started: 'Work started',
};

export default function ActivityTimeline({ activity = [], createdAt }) {
  const items = [...(activity || [])].reverse();
  const empty = items.length === 0;

  return (
    <div className="card p-5">
      <h3 className="font-semibold text-white text-sm mb-3">Activity Timeline</h3>
      {empty ? (
        <div className="space-y-3">
          <TimelineRow
            icon={PlusCircle}
            title="Ticket created"
            meta={createdAt ? formatDateTime(createdAt) : ''}
            body="No additional activity recorded on this ticket yet."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const Icon = ICONS[item.type] || RefreshCw;
            return (
              <TimelineRow
                key={item.id}
                icon={Icon}
                title={LABELS[item.type] || item.type}
                meta={`${item.actor_name || item.actor_role || 'System'} · ${formatDateTime(item.created_at)}`}
                body={item.message}
                status={item.from_status && item.to_status ? `${item.from_status} → ${item.to_status}` : null}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function TimelineRow({ icon: Icon, title, meta, body, status }) {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-xl bg-surface-800 border border-surface-700/50 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-surface-400" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-surface-200">{title}</span>
          {status && <span className="text-[10px] uppercase tracking-wide text-brand-400">{status.replace(/_/g, ' ')}</span>}
        </div>
        {meta && <p className="text-xs text-surface-600">{meta}</p>}
        {body && <p className="text-sm text-surface-400 mt-1 whitespace-pre-wrap">{body}</p>}
      </div>
    </div>
  );
}
