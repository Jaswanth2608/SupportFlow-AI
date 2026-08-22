import { Bot } from 'lucide-react';

export default function LandingFooter() {
  return (
    <footer className="border-t border-white/5 bg-surface-950">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500/20 to-accent/20 flex items-center justify-center border border-white/10">
              <Bot className="w-4 h-4 text-brand-400" />
            </div>
            <span className="font-semibold text-surface-300 text-sm">SupportFlow AI</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-surface-500">
            <span>AI-Powered Customer Support</span>
            <span>•</span>
            <span>Built with Intelligence</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
