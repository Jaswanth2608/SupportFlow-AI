import { Link } from 'react-router-dom';
import BrandMark from '../BrandMark';

export default function LandingFooter() {
  return (
    <footer className="border-t border-white/5 bg-surface-950">
      <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <BrandMark
          size={28}
          wordmarkClassName="font-semibold text-white text-sm"
        />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-surface-500">
          <a href="#workflow" className="hover:text-white transition-colors">How it works</a>
          <a href="#product" className="hover:text-white transition-colors">In action</a>
          <Link to="/login" className="hover:text-white transition-colors">Sign in</Link>
          <Link to="/signup" className="hover:text-white transition-colors">Create account</Link>
        </div>
        <span className="text-xs text-surface-600">© {new Date().getFullYear()} SupportFlow AI</span>
      </div>
    </footer>
  );
}
