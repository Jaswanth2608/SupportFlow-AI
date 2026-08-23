import { motion } from 'framer-motion';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card p-8 flex flex-col items-center justify-center text-center">
      {Icon && (
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
          className="w-14 h-14 rounded-2xl bg-surface-800/80 border border-surface-700/50 flex items-center justify-center mb-4"
        >
          <Icon className="w-7 h-7 text-surface-500" />
        </motion.div>
      )}
      <h3 className="text-lg font-semibold text-white mb-1">{title}</h3>
      <p className="text-sm text-surface-400 max-w-sm mb-6">{description}</p>
      {action}
    </div>
  );
}
