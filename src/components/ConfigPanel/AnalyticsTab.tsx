import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props { agent: Agent; }

// Simple bar chart using divs
const MiniChart = ({ data, color }: { data: number[]; color: string }) => {
  const max = Math.max(...data);
  return (
    <div className="flex items-end gap-1 h-16">
      {data.map((v, i) => (
        <motion.div
          key={i}
          className="flex-1 rounded-t"
          style={{ background: color + (i === data.length - 1 ? '' : '66') }}
          initial={{ height: 0 }}
          animate={{ height: `${(v / max) * 100}%` }}
          transition={{ duration: 0.5, delay: i * 0.04 }}
        />
      ))}
    </div>
  );
};

export default function AnalyticsTab({ agent }: Props) {
  const taskData = [12, 18, 15, 22, 19, 28, agent.tasksCompleted % 30 + 10];
  const tokenData = [4200, 5100, 3800, 6200, 5400, 7100, 5800];
  const costData = [0.42, 0.51, 0.38, 0.62, 0.54, 0.71, agent.costToday];

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="space-y-4">
      {/* Game stats header */}
      <div
        className="rounded-xl p-4"
        style={{ background: 'linear-gradient(135deg, #1e2436, #252d45)', border: '1px solid #2a3045' }}
      >
        <div className="pixel-font text-xs mb-3" style={{ color: agent.color }}>PERFORMANCE STATS</div>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Level', value: agent.level, icon: '⭐', color: '#fbbf24', max: 20 },
            { label: 'Productivity', value: `${agent.productivity}%`, icon: '⚡', color: '#4ade80', pct: agent.productivity },
            { label: 'Accuracy', value: `${agent.accuracy}%`, icon: '🎯', color: '#60a5fa', pct: agent.accuracy },
            { label: 'Reliability', value: '96%', icon: '🛡️', color: '#a855f7', pct: 96 },
          ].map(s => (
            <div key={s.label} className="rounded-lg p-3" style={{ background: '#1a1f2e' }}>
              <div className="flex items-center gap-1.5 mb-1">
                <span>{s.icon}</span>
                <span className="text-xs text-gray-400">{s.label}</span>
              </div>
              <div className="text-lg font-bold" style={{ color: s.color }}>{s.value}</div>
              {s.pct !== undefined && (
                <div className="mt-1 h-1 rounded-full overflow-hidden" style={{ background: '#252d45' }}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: s.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${s.pct}%` }}
                    transition={{ duration: 0.8 }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Tasks this week */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="flex justify-between items-center mb-3">
          <div className="text-xs text-gray-400">Tasks Completed (7 days)</div>
          <div className="text-xs font-semibold" style={{ color: '#4ade80' }}>
            {taskData.reduce((a, b) => a + b, 0)} total
          </div>
        </div>
        <MiniChart data={taskData} color="#4ade80" />
        <div className="flex justify-between mt-1">
          {weekDays.map(d => (
            <div key={d} className="text-xs text-gray-600 flex-1 text-center">{d}</div>
          ))}
        </div>
      </div>

      {/* Token usage */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="flex justify-between items-center mb-3">
          <div className="text-xs text-gray-400">Token Usage (7 days)</div>
          <div className="text-xs font-semibold" style={{ color: '#60a5fa' }}>
            {(tokenData.reduce((a, b) => a + b, 0) / 1000).toFixed(1)}K total
          </div>
        </div>
        <MiniChart data={tokenData} color="#60a5fa" />
        <div className="flex justify-between mt-1">
          {weekDays.map(d => (
            <div key={d} className="text-xs text-gray-600 flex-1 text-center">{d}</div>
          ))}
        </div>
      </div>

      {/* Cost breakdown */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="flex justify-between items-center mb-3">
          <div className="text-xs text-gray-400">API Cost (7 days)</div>
          <div className="text-xs font-semibold" style={{ color: '#f59e0b' }}>
            ${costData.reduce((a, b) => a + b, 0).toFixed(2)} total
          </div>
        </div>
        <MiniChart data={costData} color="#f59e0b" />
        <div className="flex justify-between mt-1">
          {weekDays.map(d => (
            <div key={d} className="text-xs text-gray-600 flex-1 text-center">{d}</div>
          ))}
        </div>
      </div>

      {/* Lifetime stats */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-3">Lifetime Statistics</div>
        <div className="space-y-2">
          {[
            { label: 'Total Tasks Completed', value: agent.tasksCompleted },
            { label: 'Total Tokens Used', value: `${(agent.tokenUsage / 1000).toFixed(1)}K` },
            { label: 'Avg Response Time', value: '1.8s' },
            { label: 'Error Rate', value: '2.1%' },
            { label: 'Days Active', value: '28' },
          ].map(s => (
            <div key={s.label} className="flex justify-between text-xs">
              <span className="text-gray-500">{s.label}</span>
              <span className="text-gray-200 font-mono">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
