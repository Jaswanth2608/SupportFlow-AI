import { useState } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Ticket,
  BookOpen,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../utils/helpers';
import NotificationBell from '../components/NotificationBell';
import BrandMark from '../components/BrandMark';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/tickets', icon: Ticket, label: 'Tickets' },
  { to: '/knowledge', icon: BookOpen, label: 'Knowledge Base' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
];

const AGENT_NAV_ITEMS = [
  { to: '/agent/dashboard', icon: LayoutDashboard, label: 'Agent Dashboard' },
  { to: '/tickets', icon: Ticket, label: 'Ticket Queue' },
  { to: '/knowledge', icon: BookOpen, label: 'Knowledge Base' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
];

function pageTitle(pathname) {
  if (pathname.startsWith('/tickets/new')) return 'New ticket';
  if (pathname.startsWith('/tickets/')) return 'Ticket';
  if (pathname.startsWith('/tickets')) return 'Tickets';
  if (pathname.startsWith('/knowledge')) return 'Knowledge';
  if (pathname.startsWith('/analytics')) return 'Analytics';
  if (pathname.startsWith('/agent')) return 'Command center';
  return 'Dashboard';
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const isAgent = user?.role === 'agent' || user?.role === 'admin';
  const navItems = isAgent ? AGENT_NAV_ITEMS : NAV_ITEMS;

  return (
    <div className="flex h-screen bg-surface-950 overflow-hidden">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-[18%] w-72 h-72 bg-brand-600/6 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-[18%] w-72 h-72 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <motion.aside
        animate={{ width: collapsed ? 72 : 240 }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
        className="relative flex flex-col glass-sidebar h-full z-10"
      >
        <div className="flex items-center gap-2.5 px-3 h-14 border-b border-white/5">
          <BrandMark size={32} showWordmark={false} />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
                className="font-bold text-white text-sm tracking-tight whitespace-nowrap overflow-hidden"
              >
                SupportFlow AI
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {!collapsed && (
          <div className="mx-2.5 mt-3 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] text-emerald-400 font-medium">AI system active</span>
            </div>
          </div>
        )}

        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => {
            const isActive = location.pathname === to ||
              (to !== '/dashboard' && to !== '/agent/dashboard' && location.pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  'group flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-brand-600/15 text-brand-300 border border-brand-500/20'
                    : 'text-surface-400 hover:bg-surface-800/60 hover:text-surface-200 border border-transparent'
                )}
              >
                <Icon className={cn(
                  'w-4.5 h-4.5 w-4 h-4 shrink-0',
                  isActive ? 'text-brand-400' : 'text-surface-500 group-hover:text-surface-300'
                )} />
                <AnimatePresence>
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            );
          })}
        </nav>

        <div className="px-2 py-3 border-t border-white/5">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500/20 to-accent/20 flex items-center justify-center shrink-0 border border-white/10">
              <Users className="w-3.5 h-3.5 text-brand-400" />
            </div>
            <AnimatePresence>
              {!collapsed && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-surface-200 truncate">{user?.name || 'User'}</p>
                  <p className="text-[10px] text-surface-500 truncate capitalize flex items-center gap-1">
                    <Zap className="w-3 h-3 text-brand-400" />
                    {user?.role || 'customer'}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
            <button
              onClick={async () => {
                await signOut();
                navigate('/login');
              }}
              className="p-1.5 rounded-md text-surface-500 hover:text-surface-200 hover:bg-surface-800 transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute top-[3.25rem] -right-3 w-6 h-6 rounded-full bg-surface-800 border border-surface-700 shadow-elevated flex items-center justify-center text-surface-400 hover:text-surface-200 hover:bg-surface-700 transition-all z-20"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
        </button>
      </motion.aside>

      <div className="flex-1 flex flex-col min-w-0 relative">
        <header className="app-shell h-14 px-5 lg:px-7 flex items-center justify-between shrink-0 z-10">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-surface-500">SupportFlow</p>
            <p className="text-sm font-semibold text-white leading-tight">{pageTitle(location.pathname)}</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-surface-400">
            <NotificationBell />
            <span className="hidden sm:inline capitalize">{user?.role}</span>
            <span className="hidden sm:inline text-surface-700">·</span>
            <span className="truncate max-w-[160px]">{user?.name}</span>
          </div>
        </header>
        <main className="flex-1 overflow-auto relative">
          <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none" />
          <div className="relative z-10">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              <Outlet />
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
