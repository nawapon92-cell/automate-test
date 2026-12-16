
import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props {
  agent: Agent;
  onUpdate: (agent: Agent) => void;
}

const MEMORY_OPTIONS = [
  { id: 'none', label: 'No Memory', desc: 'Fresh context every conversation', emoji: '🚫', color: '#6b7280' },
  { id: 'session', label: 'Session Memory', desc: 'Remember within a single session', emoji: '⚡', color: '#60a5fa' },
  { id: '7days', label: '7 Days', desc: 'Remember conversations for a week', emoji: '📅', color: '#a855f7' },
  { id: '30days', label: '30 Days', desc: 'Remember for the past month', emoji: '🗓️', color: '#f59e0b' },
  { id: 'permanent', label: 'Permanent', desc: 'Never forget — persistent memory', emoji: '🔒', color: '#4ade80' },
];

export default function MemoryTab({ agent, onUpdate }: Props) {
  const getMemoryId = () => {
    const m = agent.memory.toLowerCase();
    if (m.includes('none') || m === 'no memory') return 'none';
    if (m.includes('session')) return 'session';
    if (m.includes('7')) return '7days';
    if (m.includes('30')) return '30days';
    if (m.includes('permanent')) return 'permanent';
    return 'session';
  };

  const [selected, setSelected] = useState(getMemoryId());

  const selectedOpt = MEMORY_OPTIONS.find(o => o.id === selected)!;

  const memoryUsage = [
    { key: 'Conversations stored', value: '147' },
    { key: 'Total tokens cached', value: '2.4M' },
    { key: 'Memory size', value: '12.3 MB' },
    { key: 'Oldest memory', value: '14 days ago' },
  ];

  return (
    <div className="space-y-4">
      <div className="text-xs text-gray-400 mb-2">Memory Mode</div>

      <div className="space-y-2">
        {MEMORY_OPTIONS.map(opt => {
          const isSelected = selected === opt.id;
          return (
            <motion.button
              key={opt.id}
              onClick={() => setSelected(opt.id)}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="w-full text-left rounded-xl p-3 transition-all flex items-center gap-3"
              style={{
                background: isSelected ? opt.color + '22' : '#252d45',
                border: `1px solid ${isSelected ? opt.color + '66' : '#2a3045'}`,
              }}
            >
              <span className="text-2xl">{opt.emoji}</span>
              <div className="flex-1">
                <div className="font-semibold text-sm" style={{ color: isSelected ? opt.color : '#e2e8f0' }}>
                  {opt.label}
                </div>
                <div className="text-xs text-gray-500">{opt.desc}</div>
              </div>
              {isSelected && (
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-xs"
                  style={{ background: opt.color, color: 'white' }}
                >
                  ✓
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Memory usage */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-3">💾 Memory Usage</div>
        <div className="space-y-2">
          {memoryUsage.map(m => (
            <div key={m.key} className="flex justify-between text-xs">
              <span className="text-gray-500">{m.key}</span>
              <span className="text-gray-300">{m.value}</span>
            </div>
          ))}
        </div>

        <div className="mt-3">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Storage used</span>
            <span>12.3 / 100 MB</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: '#1e2436' }}>
            <div
              className="h-full rounded-full"
              style={{ width: '12.3%', background: selectedOpt.color }}
            />
          </div>
        </div>

        <button
          className="mt-3 w-full py-2 rounded-lg text-xs text-gray-500 hover:text-red-400 transition-colors"
          style={{ background: '#1e2436', border: '1px solid #2a3045' }}
        >
          🗑️ Clear Memory
        </button>
      </div>

      <button
        onClick={() => {
          const labelMap: Record<string, string> = {
            none: 'No Memory', session: 'Session Memory',
            '7days': '7 Days', '30days': '30 Days', permanent: 'Permanent',
          };
          onUpdate({ ...agent, memory: labelMap[selected] });
        }}
        className="w-full py-2.5 rounded-xl font-semibold text-sm transition-all hover:opacity-90"
        style={{ background: `linear-gradient(135deg, ${agent.color}, ${agent.color}aa)`, color: 'white' }}
      >
        Save Memory Settings
      </button>
    </div>
  );
}
