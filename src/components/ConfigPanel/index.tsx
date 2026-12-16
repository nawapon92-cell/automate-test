import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Agent } from "../../data/agents";
import { AVAILABLE_TOOLS, AI_MODELS } from '../../data/agents';
import OverviewTab from './OverviewTab';
import ModelTab from './ModelTab';
import PromptTab from './PromptTab';
import ToolsTab from './ToolsTab';
import WorkflowTab from './WorkflowTab';
import AnalyticsTab from './AnalyticsTab';
import MemoryTab from './MemoryTab';
import KnowledgeTab from './KnowledgeTab';
import LogsTab from './LogsTab';
import RunPanel from '../RunPanel';

interface Props {
  agent: Agent;
  agents: Agent[];
  onUpdate: (agent: Agent) => void;
}

const TABS = [
  { id: 'run', label: 'Run', emoji: '▶' },
  { id: 'overview', label: 'Overview', emoji: '📊' },
  { id: 'model', label: 'Model', emoji: '🧠' },
  { id: 'prompt', label: 'Prompt', emoji: '✍️' },
  { id: 'knowledge', label: 'Knowledge', emoji: '📚' },
  { id: 'tools', label: 'Tools', emoji: '🔧' },
  { id: 'memory', label: 'Memory', emoji: '💾' },
  { id: 'workflow', label: 'Workflow', emoji: '🔀' },
  { id: 'analytics', label: 'Analytics', emoji: '📈' },
  { id: 'logs', label: 'Logs', emoji: '📋' },
];

export default function ConfigPanel({ agent, agents, onUpdate }: Props) {
  const [activeTab, setActiveTab] = useState('run');

  const availableAgents = agents.filter(a => a.id !== agent.id);

  return (
    <div className="flex flex-col h-full" style={{ background: '#1a1f2e' }}>
      {/* Agent Header */}
      <div
        className="p-4 border-b"
        style={{
          borderColor: '#2a3045',
          background: `linear-gradient(135deg, ${agent.color}15, transparent)`,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
            style={{ background: agent.color + '22', border: `2px solid ${agent.color}55` }}
          >
            {agent.emoji}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-white text-base truncate">{agent.name}</h2>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-mono"
                style={{ background: agent.color + '22', color: agent.color }}
              >
                Lv.{agent.level}
              </span>
            </div>
            <div className="text-sm text-gray-400">{agent.role} · {agent.department}</div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rounded-full pulse-dot"
                style={{
                  background:
                    agent.status === 'working' ? '#4ade80'
                      : agent.status === 'waiting' ? '#fbbf24'
                        : agent.status === 'error' ? '#f87171'
                          : '#60a5fa',
                }}
              />
              <span
                className="text-xs capitalize"
                style={{
                  color:
                    agent.status === 'working' ? '#4ade80'
                      : agent.status === 'waiting' ? '#fbbf24'
                        : agent.status === 'error' ? '#f87171'
                          : '#60a5fa',
                }}
              >
                {agent.status}
              </span>
            </div>
            <div className="text-xs text-gray-500">${agent.costToday.toFixed(2)} today</div>
          </div>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          {[
            { label: 'Productivity', value: `${agent.productivity}%`, color: '#4ade80' },
            { label: 'Accuracy', value: `${agent.accuracy}%`, color: '#60a5fa' },
            { label: 'Tasks', value: agent.tasksCompleted.toString(), color: '#a855f7' },
          ].map(s => (
            <div
              key={s.label}
              className="rounded-lg p-2 text-center"
              style={{ background: '#252d45' }}
            >
              <div className="font-bold text-sm" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs text-gray-500">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b" style={{ borderColor: '#2a3045' }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-1 px-3 py-2.5 text-xs whitespace-nowrap transition-all flex-shrink-0"
            style={{
              color: activeTab === tab.id ? 'white' : '#6b7280',
              borderBottom: activeTab === tab.id ? `2px solid ${agent.color}` : '2px solid transparent',
              background: activeTab === tab.id ? agent.color + '11' : 'transparent',
            }}
          >
            <span>{tab.emoji}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {activeTab === 'run' && <RunPanel agent={agent} onStatusChange={onUpdate} />}
            {activeTab === 'overview' && <OverviewTab agent={agent} />}
            {activeTab === 'model' && <ModelTab agent={agent} models={AI_MODELS} onUpdate={onUpdate} />}
            {activeTab === 'prompt' && <PromptTab agent={agent} onUpdate={onUpdate} />}
            {activeTab === 'knowledge' && <KnowledgeTab agent={agent} />}
            {activeTab === 'tools' && <ToolsTab agent={agent} tools={AVAILABLE_TOOLS} onUpdate={onUpdate} />}
            {activeTab === 'memory' && <MemoryTab agent={agent} onUpdate={onUpdate} />}
            {activeTab === 'workflow' && <WorkflowTab agent={agent} agents={availableAgents} onUpdate={onUpdate} />}
            {activeTab === 'analytics' && <AnalyticsTab agent={agent} />}
            {activeTab === 'logs' && <LogsTab agent={agent} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
