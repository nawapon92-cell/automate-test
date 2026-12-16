import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface ToolDef {
  id: string;
  name: string;
  emoji: string;
  category: string;
}

interface Props {
  agent: Agent;
  tools: ToolDef[];
  onUpdate: (agent: Agent) => void;
}

export default function ToolsTab({ agent, tools, onUpdate }: Props) {
  const [enabled, setEnabled] = useState<Set<string>>(new Set(agent.tools));
  const categories = [...new Set(tools.map(t => t.category))];

  const toggle = (toolName: string) => {
    const next = new Set(enabled);
    if (next.has(toolName)) {
      next.delete(toolName);
    } else {
      next.add(toolName);
    }
    setEnabled(next);
  };

  const save = () => {
    onUpdate({ ...agent, tools: [...enabled] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-gray-400">Tool Integrations</div>
        <div
          className="text-xs px-2 py-0.5 rounded-full"
          style={{ background: agent.color + '22', color: agent.color }}
        >
          {enabled.size} active
        </div>
      </div>

      {categories.map(cat => (
        <div key={cat}>
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">{cat}</div>
          <div className="space-y-2">
            {tools.filter(t => t.category === cat).map(tool => {
              const isOn = enabled.has(tool.name);
              return (
                <motion.div
                  key={tool.id}
                  className="flex items-center gap-3 rounded-xl p-3 cursor-pointer transition-all"
                  style={{
                    background: isOn ? agent.color + '11' : '#252d45',
                    border: `1px solid ${isOn ? agent.color + '44' : '#2a3045'}`,
                  }}
                  onClick={() => toggle(tool.name)}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                >
                  <span className="text-xl">{tool.emoji}</span>
                  <div className="flex-1">
                    <div className="text-sm font-medium" style={{ color: isOn ? 'white' : '#9ca3af' }}>
                      {tool.name}
                    </div>
                    <div className="text-xs text-gray-500">{tool.category}</div>
                  </div>

                  {/* Toggle */}
                  <div
                    className="relative w-10 h-5 rounded-full transition-all"
                    style={{ background: isOn ? agent.color : '#374151' }}
                  >
                    <motion.div
                      className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow"
                      animate={{ x: isOn ? 20 : 2 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ))}

      <button
        onClick={save}
        className="w-full py-2.5 rounded-xl font-semibold text-sm transition-all hover:opacity-90 mt-4"
        style={{ background: `linear-gradient(135deg, ${agent.color}, ${agent.color}aa)`, color: 'white' }}
      >
        Save Tool Settings
      </button>
    </div>
  );
}
