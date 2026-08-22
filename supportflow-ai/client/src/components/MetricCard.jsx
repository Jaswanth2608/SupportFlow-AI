import { motion } from 'framer-motion';
import { cn } from '../utils/helpers';

export default function MetricCard({
  icon: Icon,
  label,
  value,
  change,
  changeType,
  color = 'brand',
  delay = 0,
}) {
  const colorMap = {
    brand: 'from-brand-500/20 to-brand-600/5 text-brand-400',
    emerald: 'from-emerald-500/20 to-emerald-600/5 text-emerald-400',
    amber: 'from-amber-500/20 to-amber-600/5 text-amber-400',
    red: 'from-red-500/20 to-red-600/5 text-red-400',
    purple: 'from-purple-500/20 to-purple-600/5 text-purple-400',
    cyan: 'from-cyan-500/20 to-cyan-600/5 text-cyan-400',
  };

  const iconBg = {
    brand: 'bg-brand-500/10 border-brand-500/20',
    emerald: 'bg-emerald-500/10 border-emerald-500/20',
    amber: 'bg-amber-500/10 border-amber-500/20',
    red: 'bg-red-500/10 border-red-500/20',
    purple: 'bg-purple-500/10 border-purple-500/20',
    cyan: 'bg-cyan-500/10 border-cyan-500/20',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      className="metric-card group hover:-translate-y-0.5 hover:border-surface-700/70"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-xs font-medium text-surface-400 uppercase tracking-wider mb-2">{label}</p>
          <p className="text-3xl font-bold text-white tracking-tight">{value}</p>
          {change !== undefined && (
            <div className="flex items-center gap-1 mt-2">
              <span className={cn(
                'text-xs font-medium',
                changeType === 'up' ? 'text-emerald-400' : changeType === 'down' ? 'text-red-400' : 'text-surface-400'
              )}>
                {changeType === 'up' ? '↑' : changeType === 'down' ? '↓' : ''} {change}
              </span>
            </div>
          )}
        </div>
        {Icon && (
          <div className={cn(
            'p-2.5 rounded-xl border transition-all duration-300',
            iconBg[color] || iconBg.brand
          )}>
            <Icon className={cn('w-5 h-5', colorMap[color]?.split(' ').pop() || 'text-brand-400')} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
