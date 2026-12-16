import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props {
  agent: Agent;
  agents: Agent[];
  onUpdate: (agent: Agent) => void;
}

const FLOW_TYPES = [
  { id: 'sequential', label: 'Sequential', emoji: '➡️', desc: 'Run next agent after this one' },
  { id: 'conditional', label: 'Conditional', emoji: '🔀', desc: 'Branch based on output' },
  { id: 'approval', label: 'Approval Gate', emoji: '✋', desc: 'Require human approval' },
  { id: 'parallel', label: 'Parallel', emoji: '⚡', desc: 'Run multiple agents simultaneously' },
];

export default function WorkflowTab({ agent, agents, onUpdate }: Props) {
  const [connections, setConnections] = useState<string[]>(agent.connectedTo);
  const [flowType, setFlowType] = useState('sequential');
  const [showSelector, setShowSelector] = useState(false);

  const addConnection = (targetId: string) => {
    if (!connections.includes(targetId)) {
      const next = [...connections, targetId];
      setConnections(next);
      onUpdate({ ...agent, connectedTo: next });
    }
    setShowSelector(false);
  };

  const removeConnection = (targetId: string) => {
    const next = connections.filter(c => c !== targetId);
    setConnections(next);
    onUpdate({ ...agent, connectedTo: next });
  };

  const connectedAgents = agents.filter(a => connections.includes(a.id));
  const availableToAdd = agents.filter(a => !connections.includes(a.id));

  return (
    <div className="space-y-4">
      {/* Flow type selector */}
      <div>
        <div className="text-xs text-gray-400 mb-2">Connection Type</div>
        <div className="grid grid-cols-2 gap-2">
          {FLOW_TYPES.map(ft => (
            <button
              key={ft.id}
              onClick={() => setFlowType(ft.id)}
              className="text-left p-3 rounded-xl transition-all"
              style={{
                background: flowType === ft.id ? agent.color + '22' : '#252d45',
                border: `1px solid ${flowType === ft.id ? agent.color + '66' : '#2a3045'}`,
              }}
            >
              <div className="text-lg mb-1">{ft.emoji}</div>
              <div className="text-xs font-semibold" style={{ color: flowType === ft.id ? agent.color : '#e2e8f0' }}>
                {ft.label}
              </div>
              <div className="text-xs text-gray-500 mt-0.5">{ft.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Current connections */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs text-gray-400">Output Connections ({connections.length})</div>
          <button
            onClick={() => setShowSelector(!showSelector)}
            className="text-xs px-2 py-1 rounded-lg transition-all"
            style={{ background: agent.color + '22', color: agent.color, border: `1px solid ${agent.color}33` }}
          >
            + Add
          </button>
        </div>

        {/* Agent selector dropdown */}
        <AnimatePresence>
          {showSelector && availableToAdd.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-3 rounded-xl overflow-hidden"
              style={{ background: '#252d45', border: '1px solid #2a3045' }}
            >
              {availableToAdd.map(a => (
                <button
                  key={a.id}
                  onClick={() => addConnection(a.id)}
                  className="w-full flex items-center gap-3 p-3 text-left hover:bg-white/5 transition-colors border-b last:border-0"
                  style={{ borderColor: '#2a3045' }}
                >
                  <span className="text-lg">{a.emoji}</span>
                  <div>
                    <div className="text-sm text-white">{a.name}</div>
                    <div className="text-xs text-gray-500">{a.role}</div>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Connection flow visual */}
        <div className="space-y-2">
          {/* Source agent */}
          <div
            className="flex items-center gap-3 rounded-xl p-3"
            style={{
              background: agent.color + '11',
              border: `1px solid ${agent.color}44`,
            }}
          >
            <span className="text-lg">{agent.emoji}</span>
            <div>
              <div className="text-sm font-semibold text-white">{agent.name}</div>
              <div className="text-xs" style={{ color: agent.color }}>Source (this agent)</div>
            </div>
          </div>

          {connectedAgents.map((target) => (
            <div key={target.id}>
              {/* Arrow */}
              <div className="flex justify-center my-1">
                <div className="flex flex-col items-center">
                  <div
                    className="w-0.5 h-4"
                    style={{ background: `linear-gradient(to bottom, ${agent.color}88, ${target.color}88)` }}
                  />
                  <div className="text-xs text-gray-500" style={{ fontSize: '10px' }}>
                    {flowType === 'sequential' ? '→' : flowType === 'conditional' ? '?' : flowType === 'approval' ? '✋' : '⚡'}
                  </div>
                </div>
              </div>

              {/* Target agent */}
              <div
                className="flex items-center gap-3 rounded-xl p-3 group"
                style={{
                  background: target.color + '11',
                  border: `1px solid ${target.color}44`,
                }}
              >
                <span className="text-lg">{target.emoji}</span>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-white">{target.name}</div>
                  <div className="text-xs text-gray-500">{target.role}</div>
                </div>
                <button
                  onClick={() => removeConnection(target.id)}
                  className="text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 text-xs"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}

          {connections.length === 0 && (
            <div
              className="text-center p-4 rounded-xl text-xs text-gray-500"
              style={{ background: '#252d45', border: '1px dashed #2a3045' }}
            >
              No connections yet. Add agents to create a workflow.
            </div>
          )}
        </div>
      </div>

      {/* Workflow settings */}
      {flowType === 'conditional' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-xl p-4"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        >
          <div className="text-xs text-gray-400 mb-2">Condition Expression</div>
          <input
            type="text"
            placeholder="output.confidence > 0.8"
            className="w-full px-3 py-2 rounded-lg text-xs text-white outline-none font-mono"
            style={{ background: '#1e2436', border: '1px solid #2a3045' }}
          />
          <div className="text-xs text-gray-600 mt-1">Use output variables in conditions</div>
        </motion.div>
      )}

      {flowType === 'approval' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-xl p-4"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        >
          <div className="text-xs text-gray-400 mb-2">Approval Settings</div>
          <select
            className="w-full px-3 py-2 rounded-lg text-xs text-white outline-none"
            style={{ background: '#1e2436', border: '1px solid #2a3045' }}
          >
            <option>Notify via Email</option>
            <option>Notify via Slack</option>
            <option>In-app notification</option>
          </select>
          <div className="text-xs text-gray-600 mt-1">Human approval required before proceeding</div>
        </motion.div>
      )}
    </div>
  );
}
