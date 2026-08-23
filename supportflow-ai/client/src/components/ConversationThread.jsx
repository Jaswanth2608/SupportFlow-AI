import { Bot, User, Headset } from 'lucide-react';
import { formatDateTime } from '../utils/helpers';

export default function ConversationThread({ messages = [], viewerRole = 'agent' }) {
  if (!messages.length) {
    return (
      <p className="text-sm text-surface-500 text-center py-6">
        {viewerRole === 'customer' ? 'No messages yet. Support will respond shortly.' : 'No messages yet.'}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {messages.map((msg) => {
        const role = msg.sender_type || 'customer';
        const label = role === 'ai'
          ? 'AI Assistant'
          : role === 'agent'
            ? (viewerRole === 'customer' ? (msg.sender_name || 'Support') : (msg.sender_name || 'Agent'))
            : (viewerRole === 'customer' ? 'You' : (msg.sender_name || 'Customer'));

        return (
          <div key={msg.id} className="flex gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              role === 'ai' ? 'bg-brand-500/10 border border-brand-500/20'
                : role === 'agent' ? 'bg-emerald-500/10 border border-emerald-500/20'
                : 'bg-surface-800 border border-surface-700/50'
            }`}>
              {role === 'ai' ? (
                <Bot className="w-4 h-4 text-brand-400" />
              ) : role === 'agent' ? (
                <Headset className="w-4 h-4 text-emerald-400" />
              ) : (
                <User className="w-4 h-4 text-surface-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-surface-200">{label}</span>
                <span className="text-xs text-surface-600">{formatDateTime(msg.created_at)}</span>
              </div>
              <p className="text-sm text-surface-400 whitespace-pre-wrap">{msg.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
