import { motion } from 'framer-motion';
import type { Agent } from '../data/agents';

interface Props {
  agent: Agent;
  isSelected: boolean;
  onClick: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  working: '#4ade80',
  waiting: '#fbbf24',
  idle: '#60a5fa',
  error: '#f87171',
};

export default function AgentCard({ agent, isSelected, onClick }: Props) {
  return (
    <motion.div
      onClick={onClick}
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      className="relative cursor-pointer rounded-xl p-3 transition-all"
      style={{
        background: isSelected
          ? `linear-gradient(135deg, ${agent.color}22, ${agent.color}11)`
          : '#1e2436',
        border: `1px solid ${isSelected ? agent.color + '66' : '#2a3045'}`,
        boxShadow: isSelected ? `0 0 16px ${agent.color}22` : 'none',
      }}
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 pixel-font"
          style={{ background: agent.color + '22', color: agent.color, border: `1px solid ${agent.color}44` }}
        >
          {agent.emoji}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="font-semibold text-sm text-white truncate">{agent.name}</span>
            <div
              className="w-2 h-2 rounded-full flex-shrink-0 pulse-dot"
              style={{ background: STATUS_COLORS[agent.status] }}
            />
          </div>
          <div className="text-xs text-gray-400 truncate">{agent.role}</div>
          <div className="text-xs text-gray-500 truncate mt-0.5">{agent.task}</div>
        </div>

        {/* Level badge */}
        <div
          className="text-xs font-bold px-1.5 py-0.5 rounded flex-shrink-0"
          style={{ background: agent.color + '22', color: agent.color, fontFamily: 'monospace' }}
        >
          Lv.{agent.level}
        </div>
      </div>

      {/* Progress bar */}
      {agent.status === 'working' && (
        <div className="mt-2">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Progress</span>
            <span>{agent.progress}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#2a3045' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: agent.color }}
              initial={{ width: 0 }}
              animate={{ width: `${agent.progress}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
        </div>
      )}

      {agent.status === 'error' && (
        <div
          className="mt-2 text-xs px-2 py-1 rounded"
          style={{ background: '#f8717122', color: '#f87171', border: '1px solid #f8717133' }}
        >
          ⚠ {agent.task}
        </div>
      )}

      {isSelected && (
        <div
          className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full"
          style={{ background: agent.color }}
        />
      )}
    </motion.div>
  );
}
