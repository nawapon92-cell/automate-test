import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props { agent: Agent; }

const StatBar = ({ label, value, max, color }: { label: string; value: number; max: number; color: string }) => (
  <div className="mb-3">
    <div className="flex justify-between text-xs mb-1">
      <span className="text-gray-400">{label}</span>
      <span style={{ color }}>{value}/{max}</span>
    </div>
    <div className="h-2 rounded-full overflow-hidden" style={{ background: '#252d45' }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }}
        initial={{ width: 0 }}
        animate={{ width: `${(value / max) * 100}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </div>
  </div>
);

export default function OverviewTab({ agent }: Props) {
  const recentActivity = [
    { time: '2m ago', action: 'Completed analysis report', type: 'success' },
    { time: '8m ago', action: 'Fetched 24 sources', type: 'info' },
    { time: '15m ago', action: 'Started market analysis', type: 'info' },
    { time: '1h ago', action: 'Memory synced', type: 'success' },
    { time: '2h ago', action: 'API call failed - retried', type: 'warn' },
  ];

  return (
    <div className="space-y-4">
      {/* Game-style stats */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="flex items-center gap-2 mb-3">
          <span className="pixel-font text-xs" style={{ color: agent.color }}>AGENT STATS</span>
        </div>
        <StatBar label="Productivity" value={agent.productivity} max={100} color="#4ade80" />
        <StatBar label="Accuracy" value={agent.accuracy} max={100} color="#60a5fa" />
        <StatBar label="Speed" value={Math.min(agent.tasksCompleted, 100)} max={100} color="#a855f7" />
        <StatBar label="XP Progress" value={65} max={100} color={agent.color} />
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Level', value: agent.level, emoji: '⭐', color: '#fbbf24' },
          { label: 'Tasks Done', value: agent.tasksCompleted, emoji: '✅', color: '#4ade80' },
          { label: 'Tokens Used', value: `${(agent.tokenUsage / 1000).toFixed(1)}K`, emoji: '🔤', color: '#60a5fa' },
          { label: 'Cost Today', value: `$${agent.costToday.toFixed(2)}`, emoji: '💰', color: '#f59e0b' },
          { label: 'Active Tools', value: agent.tools.length, emoji: '🔧', color: '#a855f7' },
          { label: 'Memory', value: agent.memory.replace(' Memory', ''), emoji: '💾', color: '#34d399' },
        ].map(m => (
          <div
            key={m.label}
            className="rounded-xl p-3"
            style={{ background: '#1e2436', border: '1px solid #2a3045' }}
          >
            <div className="text-lg mb-1">{m.emoji}</div>
            <div className="text-lg font-bold" style={{ color: m.color }}>{m.value}</div>
            <div className="text-xs text-gray-500">{m.label}</div>
          </div>
        ))}
      </div>

      {/* Current task */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-2">Current Task</div>
        <div className="text-sm text-white mb-2">{agent.task}</div>
        {agent.status === 'working' && (
          <>
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Progress</span>
              <span>{agent.progress}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: '#1e2436' }}>
              <motion.div
                className="h-full rounded-full shimmer"
                animate={{ width: `${agent.progress}%` }}
                transition={{ duration: 0.8 }}
              />
            </div>
          </>
        )}
      </div>

      {/* Recent activity */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-3">Recent Activity</div>
        <div className="space-y-2">
          {recentActivity.map((act, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <div
                className="w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0"
                style={{
                  background:
                    act.type === 'success' ? '#4ade80'
                      : act.type === 'warn' ? '#fbbf24'
                        : '#60a5fa',
                }}
              />
              <div className="flex-1 text-gray-300">{act.action}</div>
              <div className="text-gray-500 flex-shrink-0">{act.time}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
