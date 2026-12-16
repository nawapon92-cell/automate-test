import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { INITIAL_AGENTS } from './data/agents';
import type { Agent } from './data/agents';
import TopBar from './components/TopBar';
import AgentSidebar from './components/AgentSidebar';
import IsometricOffice from './components/IsometricOffice';
import ConfigPanel from './components/ConfigPanel/index';
import HireAgentModal from './components/HireAgentModal';
import ReelStudio from './reel/ReelStudio';

const STATUS_COLORS: Record<string, string> = {
  working: '#4ade80',
  waiting: '#fbbf24',
  idle: '#60a5fa',
  error: '#f87171',
};

function WorkflowView({
  agents,
  selectedAgent,
  onSelectAgent,
}: {
  agents: Agent[];
  selectedAgent: Agent | null;
  onSelectAgent: (a: Agent) => void;
}) {
  const chains = [
    ['research-001', 'writer-001', 'voice-001', 'video-001', 'publisher-001'],
    ['sales-001', 'support-001'],
    ['finance-001'],
  ];

  return (
    <div className="w-full h-full overflow-auto p-8">
      <div className="max-w-4xl mx-auto space-y-12">
        {chains.map((chain, ci) => {
          const chainAgents = chain
            .map(id => agents.find(a => a.id === id))
            .filter(Boolean) as Agent[];
          const labels = ['YouTube Story Pipeline', 'Sales & Support Flow', 'Finance Operations'];
          return (
            <div key={ci}>
              <div className="flex items-center gap-3 mb-5">
                <div className="text-xs text-gray-500 uppercase tracking-widest">{labels[ci]}</div>
                <div className="flex-1 h-px" style={{ background: '#2a3045' }} />
              </div>
              <div className="flex items-center gap-0 flex-wrap">
                {chainAgents.map((agent, i) => (
                  <div key={agent.id} className="flex items-center">
                    <motion.div
                      whileHover={{ y: -4, scale: 1.03 }}
                      onClick={() => onSelectAgent(agent)}
                      className="cursor-pointer rounded-2xl p-4 w-32 text-center"
                      style={{
                        background: selectedAgent?.id === agent.id
                          ? agent.color + '22'
                          : '#1e2436',
                        border: `2px solid ${selectedAgent?.id === agent.id ? agent.color : '#2a3045'}`,
                        boxShadow: selectedAgent?.id === agent.id
                          ? `0 0 20px ${agent.color}33`
                          : 'none',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div className="text-3xl mb-2">{agent.emoji}</div>
                      <div className="text-xs font-semibold text-white truncate">
                        {agent.name.split(' ')[0]}
                      </div>
                      <div className="text-xs text-gray-500 truncate">{agent.role.split(' ')[0]}</div>
                      <div className="flex items-center justify-center gap-1 mt-2">
                        <div
                          className="w-1.5 h-1.5 rounded-full pulse-dot"
                          style={{ background: STATUS_COLORS[agent.status] }}
                        />
                        <span className="text-xs capitalize" style={{ color: STATUS_COLORS[agent.status] }}>
                          {agent.status}
                        </span>
                      </div>
                      {agent.status === 'working' && (
                        <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: '#2a3045' }}>
                          <motion.div
                            className="h-full rounded-full"
                            style={{ background: agent.color, width: `${agent.progress}%` }}
                          />
                        </div>
                      )}
                    </motion.div>

                    {i < chainAgents.length - 1 && (
                      <div className="flex items-center mx-2">
                        <svg width="44" height="20" viewBox="0 0 44 20">
                          <defs>
                            <marker
                              id={`arr-${ci}-${i}`}
                              viewBox="0 0 10 10"
                              refX="9" refY="5"
                              markerWidth="5" markerHeight="5"
                              orient="auto"
                            >
                              <path d="M 0 0 L 10 5 L 0 10 z" fill={agent.color} opacity="0.7" />
                            </marker>
                          </defs>
                          <line
                            x1="4" y1="10" x2="36" y2="10"
                            stroke={agent.color}
                            strokeWidth="2"
                            strokeOpacity="0.5"
                            strokeDasharray="6,4"
                            className="flow-line"
                            markerEnd={`url(#arr-${ci}-${i})`}
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type Section = 'reel' | 'office';

function SectionSwitch({ section, onChange }: { section: Section; onChange: (s: Section) => void }) {
  const tabs: { id: Section; label: string }[] = [
    { id: 'reel', label: '🎬 Reel Studio' },
    { id: 'office', label: '🏢 AI Office' },
  ];
  return (
    <div className="flex items-center gap-1 px-3 h-9 flex-shrink-0 border-b" style={{ background: '#11151f', borderColor: '#2a3045' }}>
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className="px-3 py-1 rounded-md text-xs transition-all"
          style={{
            background: section === t.id ? '#7c3aed33' : 'transparent',
            color: section === t.id ? '#d8b4fe' : '#6b7280',
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function App() {
  const [section, setSection] = useState<Section>('reel');
  if (section === 'reel') {
    return (
      <div className="flex flex-col h-screen" style={{ background: '#0f1117' }}>
        <SectionSwitch section={section} onChange={setSection} />
        <div className="flex-1 overflow-hidden">
          <ReelStudio />
        </div>
      </div>
    );
  }
  return <Office section={section} onSection={setSection} />;
}

function Office({ section, onSection }: { section: Section; onSection: (s: Section) => void }) {
  const [agents, setAgents] = useState<Agent[]>(INITIAL_AGENTS);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(agents[0]);
  const [showHireModal, setShowHireModal] = useState(false);
  const [officeView, setOfficeView] = useState(true);

  const activeCount = agents.filter(a => a.status === 'working').length;
  const totalCost = agents.reduce((s, a) => s + a.costToday, 0);

  const handleUpdateAgent = (updated: Agent) => {
    setAgents(prev => prev.map(a => a.id === updated.id ? updated : a));
    setSelectedAgent(updated);
  };

  const handleHireAgent = (newAgent: Agent) => {
    setAgents(prev => [...prev, newAgent]);
    setSelectedAgent(newAgent);
  };

  return (
    <div className="flex flex-col h-screen" style={{ background: '#0f1117' }}>
      <SectionSwitch section={section} onChange={onSection} />
      <TopBar
        agentCount={agents.length}
        activeCount={activeCount}
        totalCost={totalCost}
        onHireAgent={() => setShowHireModal(true)}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Agent list sidebar */}
        <div className="w-64 flex-shrink-0 overflow-hidden">
          <AgentSidebar
            agents={agents}
            selectedAgent={selectedAgent}
            onSelectAgent={setSelectedAgent}
          />
        </div>

        {/* Center: Office */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* View toggle bar */}
          <div
            className="flex items-center gap-2 px-4 py-2 border-b text-xs flex-shrink-0"
            style={{ background: '#161b28', borderColor: '#2a3045' }}
          >
            <button
              onClick={() => setOfficeView(true)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all"
              style={{
                background: officeView ? '#7c3aed33' : 'transparent',
                color: officeView ? '#a855f7' : '#6b7280',
                border: officeView ? '1px solid #7c3aed55' : '1px solid transparent',
              }}
            >
              🏢 Office View
            </button>
            <button
              onClick={() => setOfficeView(false)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all"
              style={{
                background: !officeView ? '#7c3aed33' : 'transparent',
                color: !officeView ? '#a855f7' : '#6b7280',
                border: !officeView ? '1px solid #7c3aed55' : '1px solid transparent',
              }}
            >
              🔀 Workflow View
            </button>
            <div className="flex-1" />
            <span className="text-gray-600 hidden md:block">
              Click employee to configure · Hover to preview
            </span>
          </div>

          {/* Canvas area */}
          <div className="flex-1 overflow-hidden relative">
            <AnimatePresence mode="wait">
              {officeView ? (
                <motion.div
                  key="office"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full h-full"
                >
                  <IsometricOffice
                    agents={agents}
                    selectedAgent={selectedAgent}
                    onSelectAgent={setSelectedAgent}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="workflow"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full h-full"
                >
                  <WorkflowView
                    agents={agents}
                    selectedAgent={selectedAgent}
                    onSelectAgent={setSelectedAgent}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: Config panel */}
        <div
          className="flex-shrink-0 overflow-hidden border-l"
          style={{ width: '340px', borderColor: '#2a3045' }}
        >
          <AnimatePresence mode="wait">
            {selectedAgent ? (
              <motion.div
                key={selectedAgent.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="h-full"
              >
                <ConfigPanel
                  agent={selectedAgent}
                  agents={agents}
                  onUpdate={handleUpdateAgent}
                />
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex items-center justify-center text-center p-6"
                style={{ background: '#1a1f2e' }}
              >
                <div>
                  <div className="text-4xl mb-3">👆</div>
                  <div className="text-sm text-gray-400 mb-1">Select an Agent</div>
                  <div className="text-xs text-gray-600">
                    Click an employee in the office or from the list to configure them
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {showHireModal && (
        <HireAgentModal
          onClose={() => setShowHireModal(false)}
          onHire={handleHireAgent}
        />
      )}
    </div>
  );
}

export default App;
