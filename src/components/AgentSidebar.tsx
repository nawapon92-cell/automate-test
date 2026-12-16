import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Agent } from "../data/agents";
import { WORKFLOW_TEMPLATES } from '../data/agents';
import AgentCard from './AgentCard';

interface Props {
  agents: Agent[];
  selectedAgent: Agent | null;
  onSelectAgent: (agent: Agent) => void;
}

type FilterStatus = 'all' | 'working' | 'waiting' | 'idle' | 'error';

const STATUS_COLORS: Record<string, string> = {
  working: '#4ade80',
  waiting: '#fbbf24',
  idle: '#60a5fa',
  error: '#f87171',
};

export default function AgentSidebar({ agents, selectedAgent, onSelectAgent }: Props) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [view, setView] = useState<'agents' | 'workflows'>('agents');
  const [search, setSearch] = useState('');

  const filtered = agents.filter(a => {
    if (filter !== 'all' && a.status !== filter) return false;
    if (search && !a.name.toLowerCase().includes(search.toLowerCase()) &&
        !a.role.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const counts = {
    working: agents.filter(a => a.status === 'working').length,
    waiting: agents.filter(a => a.status === 'waiting').length,
    idle: agents.filter(a => a.status === 'idle').length,
    error: agents.filter(a => a.status === 'error').length,
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: '#161b28', borderRight: '1px solid #2a3045' }}
    >
      {/* Header */}
      <div className="p-3 border-b" style={{ borderColor: '#2a3045' }}>
        {/* View toggle */}
        <div className="flex gap-1 mb-3 p-1 rounded-lg" style={{ background: '#252d45' }}>
          {['agents', 'workflows'].map(v => (
            <button
              key={v}
              onClick={() => setView(v as 'agents' | 'workflows')}
              className="flex-1 py-1 rounded-md text-xs font-medium capitalize transition-all"
              style={{
                background: view === v ? '#1a1f2e' : 'transparent',
                color: view === v ? 'white' : '#6b7280',
              }}
            >
              {v === 'agents' ? `👤 Agents (${agents.length})` : '🔀 Workflows'}
            </button>
          ))}
        </div>

        {view === 'agents' && (
          <>
            {/* Search */}
            <input
              type="text"
              placeholder="Search agents..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs text-white outline-none mb-2"
              style={{ background: '#252d45', border: '1px solid #2a3045' }}
            />

            {/* Status filters */}
            <div className="flex gap-1">
              <button
                onClick={() => setFilter('all')}
                className="flex-1 text-xs py-1 rounded-md transition-all"
                style={{
                  background: filter === 'all' ? '#3730a3' : '#252d45',
                  color: filter === 'all' ? 'white' : '#6b7280',
                }}
              >
                All
              </button>
              {(Object.entries(counts) as [string, number][]).map(([status, count]) => (
                <button
                  key={status}
                  onClick={() => setFilter(status as FilterStatus)}
                  className="flex-1 text-xs py-1 rounded-md flex items-center justify-center gap-0.5 transition-all"
                  style={{
                    background: filter === status ? STATUS_COLORS[status] + '33' : '#252d45',
                    color: filter === status ? STATUS_COLORS[status] : '#6b7280',
                    border: filter === status ? `1px solid ${STATUS_COLORS[status]}55` : '1px solid transparent',
                  }}
                >
                  <span>{count}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {view === 'agents' ? (
          filtered.length > 0 ? (
            filtered.map(agent => (
              <AgentCard
                key={agent.id}
                agent={agent}
                isSelected={selectedAgent?.id === agent.id}
                onClick={() => onSelectAgent(agent)}
              />
            ))
          ) : (
            <div className="text-center py-8 text-xs text-gray-500">
              No agents match the filter
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-gray-400 mb-2">Workflow Templates</div>
            {WORKFLOW_TEMPLATES.map(wf => (
              <motion.div
                key={wf.id}
                whileHover={{ scale: 1.01 }}
                className="rounded-xl p-3 cursor-pointer card-hover"
                style={{ background: '#1e2436', border: '1px solid #2a3045' }}
              >
                <div className="flex items-start gap-2 mb-2">
                  <span className="text-2xl">{wf.emoji}</span>
                  <div>
                    <div className="font-semibold text-sm text-white">{wf.name}</div>
                    <div className="text-xs text-gray-400">{wf.description}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {wf.agents.map((a, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{ background: wf.color + '22', color: wf.color, border: `1px solid ${wf.color}33` }}
                      >
                        {a}
                      </span>
                      {i < wf.agents.length - 1 && <span className="text-gray-600 text-xs">→</span>}
                    </div>
                  ))}
                </div>
                <button
                  className="mt-2 w-full py-1.5 rounded-lg text-xs font-medium transition-all hover:opacity-90"
                  style={{ background: wf.color + '22', color: wf.color, border: `1px solid ${wf.color}44` }}
                >
                  Deploy Template
                </button>
              </motion.div>
            ))}

            {/* Custom workflow */}
            <motion.div
              whileHover={{ scale: 1.01 }}
              className="rounded-xl p-4 text-center cursor-pointer"
              style={{ background: '#1e2436', border: '2px dashed #2a3045' }}
            >
              <div className="text-2xl mb-2">➕</div>
              <div className="text-sm text-gray-400">Create Custom Workflow</div>
              <div className="text-xs text-gray-600 mt-1">Build from scratch</div>
            </motion.div>
          </div>
        )}
      </div>

      {/* Footer quick stats */}
      <div
        className="p-3 border-t text-xs text-gray-500 flex justify-between"
        style={{ borderColor: '#2a3045' }}
      >
        <div className="flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
          <span>{counts.working} working</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
          <span>{counts.error} errors</span>
        </div>
      </div>
    </div>
  );
}
