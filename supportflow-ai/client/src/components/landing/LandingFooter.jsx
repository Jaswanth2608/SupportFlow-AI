import { Link } from 'react-router-dom';
import { Bot } from 'lucide-react';

export default function LandingFooter() {
  return (
    <footer className="border-t border-white/5 bg-surface-950">
      <div className="max-w-6xl mx-auto px-6 py-14">
        <div className="grid md:grid-cols-4 gap-10 mb-10">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500/20 to-accent/20 flex items-center justify-center border border-white/10">
                <Bot className="w-4 h-4 text-brand-400" />
              </div>
              <span className="font-semibold text-white text-sm">SupportFlow AI</span>
            </div>
            <p className="text-sm text-surface-500 max-w-sm leading-relaxed">
              An AI investigation layer for support tickets — classify, retrieve knowledge, and recommend the next action.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-surface-400 mb-3">Product</p>
            <div className="space-y-2 text-sm text-surface-500">
              <a href="#workflow" className="block hover:text-white transition-colors">How it works</a>
              <a href="#features" className="block hover:text-white transition-colors">Features</a>
              <a href="#technology" className="block hover:text-white transition-colors">Technology</a>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-surface-400 mb-3">Account</p>
            <div className="space-y-2 text-sm text-surface-500">
              <Link to="/login" className="block hover:text-white transition-colors">Sign in</Link>
              <Link to="/signup" className="block hover:text-white transition-colors">Create account</Link>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-white/5 text-xs text-surface-600">
          <span>SupportFlow AI</span>
          <span>AI-powered customer support intelligence</span>
        </div>
      </div>
    </footer>
  );
}
