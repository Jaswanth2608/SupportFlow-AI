import { Bot, Clock } from 'lucide-react';

/**
 * Placeholder for AI-powered features.
 * Shows a professional empty state indicating the feature is ready for implementation.
 */
export default function AIPlaceholder({ title = 'AI Analysis', description = 'This feature will be powered by AI once the integration is complete.' }) {
  return (
    <div className="rounded-xl border border-dashed border-surface-300 bg-surface-50 p-6">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-brand-50">
          <Bot className="w-5 h-5 text-brand-500" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-surface-700">{title}</h4>
          <p className="mt-1 text-sm text-surface-500">{description}</p>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-surface-400">
            <Clock className="w-3.5 h-3.5" />
            <span>Pending AI integration</span>
          </div>
        </div>
      </div>
    </div>
  );
}
