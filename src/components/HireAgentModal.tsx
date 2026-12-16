import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Agent } from '../data/agents';

interface Props {
  onClose: () => void;
  onHire: (agent: Agent) => void;
}

const ROLES = [
  { id: 'marketing', name: 'Marketing Manager', emoji: '📣', color: '#f59e0b', dept: 'Marketing' },
  { id: 'content', name: 'Content Creator', emoji: '✍️', color: '#a855f7', dept: 'Content' },
  { id: 'story', name: 'Story Writer', emoji: '📖', color: '#ec4899', dept: 'Content' },
  { id: 'video', name: 'Video Editor', emoji: '🎬', color: '#ef4444', dept: 'Media' },
  { id: 'sales', name: 'Sales Representative', emoji: '💼', color: '#34d399', dept: 'Sales' },
  { id: 'support', name: 'Customer Support', emoji: '🎧', color: '#818cf8', dept: 'Support' },
  { id: 'finance', name: 'Finance Officer', emoji: '💰', color: '#fbbf24', dept: 'Finance' },
  { id: 'hr', name: 'HR Manager', emoji: '👥', color: '#60a5fa', dept: 'HR' },
  { id: 'research', name: 'Research Analyst', emoji: '🔬', color: '#06b6d4', dept: 'Research' },
  { id: 'seo', name: 'SEO Specialist', emoji: '🔍', color: '#84cc16', dept: 'Marketing' },
  { id: 'social', name: 'Social Media Manager', emoji: '📱', color: '#f97316', dept: 'Marketing' },
  { id: 'data', name: 'Data Analyst', emoji: '📊', color: '#14b8a6', dept: 'Analytics' },
];

export default function HireAgentModal({ onClose, onHire }: Props) {
  const [step, setStep] = useState(1);
  const [selectedRole, setSelectedRole] = useState<typeof ROLES[0] | null>(null);
  const [name, setName] = useState('');
  const [hiring, setHiring] = useState(false);

  const handleHire = async () => {
    if (!selectedRole || !name.trim()) return;
    setHiring(true);
    await new Promise(r => setTimeout(r, 1200));

    const newAgent: Agent = {
      id: `${selectedRole.id}-${Date.now()}`,
      name: name,
      role: selectedRole.name,
      emoji: selectedRole.emoji,
      avatar: name.charAt(0).toUpperCase(),
      status: 'idle',
      task: 'Waiting for first assignment',
      progress: 0,
      level: 1,
      productivity: 75,
      accuracy: 80,
      costToday: 0,
      tasksCompleted: 0,
      department: selectedRole.dept,
      x: Math.floor(Math.random() * 500 + 100),
      y: Math.floor(Math.random() * 200 + 100),
      color: selectedRole.color,
      model: 'Claude Sonnet',
      temperature: 0.5,
      maxTokens: 4096,
      memory: 'Session Memory',
      tools: [],
      prompt: `You are a ${selectedRole.name}. Perform your duties professionally and efficiently.`,
      tokenUsage: 0,
      connectedTo: [],
    };

    onHire(newAgent);
    setHiring(false);
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-2xl rounded-2xl overflow-hidden"
          style={{ background: '#1a1f2e', border: '1px solid #2a3045' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: '#2a3045' }}>
            <div>
              <h2 className="font-bold text-white text-lg">Hire New Agent</h2>
              <p className="text-sm text-gray-400">
                {step === 1 ? 'Choose a role for your new AI employee' : `Customize ${selectedRole?.name}`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="p-5">
            {step === 1 ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  {ROLES.map(role => (
                    <motion.button
                      key={role.id}
                      onClick={() => { setSelectedRole(role); setStep(2); }}
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      className="p-4 rounded-xl text-left transition-all"
                      style={{ background: '#252d45', border: `1px solid #2a3045` }}
                    >
                      <div className="text-3xl mb-2">{role.emoji}</div>
                      <div className="font-semibold text-sm text-white mb-0.5">{role.name}</div>
                      <div
                        className="text-xs px-1.5 py-0.5 rounded inline-block"
                        style={{ background: role.color + '22', color: role.color }}
                      >
                        {role.dept}
                      </div>
                    </motion.button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-4">
                {/* Role preview */}
                <div
                  className="flex items-center gap-4 rounded-xl p-4"
                  style={{
                    background: selectedRole!.color + '11',
                    border: `1px solid ${selectedRole!.color}33`,
                  }}
                >
                  <span className="text-4xl">{selectedRole!.emoji}</span>
                  <div>
                    <div className="font-bold text-white">{selectedRole!.name}</div>
                    <div className="text-sm text-gray-400">{selectedRole!.dept} Department</div>
                    <div className="text-xs text-gray-500 mt-1">Level 1 · Starting Stats</div>
                  </div>
                </div>

                {/* Name input */}
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Agent Name</label>
                  <input
                    type="text"
                    placeholder={`e.g. Alex ${selectedRole!.name.split(' ')[0]}`}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    autoFocus
                    className="w-full px-4 py-3 rounded-xl text-white outline-none text-sm"
                    style={{ background: '#252d45', border: '1px solid #2a3045' }}
                    onKeyDown={e => e.key === 'Enter' && handleHire()}
                  />
                </div>

                {/* Starting stats preview */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Level', value: '1', emoji: '⭐' },
                    { label: 'Productivity', value: '75%', emoji: '⚡' },
                    { label: 'Accuracy', value: '80%', emoji: '🎯' },
                  ].map(s => (
                    <div
                      key={s.label}
                      className="rounded-xl p-3 text-center"
                      style={{ background: '#252d45', border: '1px solid #2a3045' }}
                    >
                      <div className="text-xl mb-1">{s.emoji}</div>
                      <div className="font-bold text-sm" style={{ color: selectedRole!.color }}>{s.value}</div>
                      <div className="text-xs text-gray-500">{s.label}</div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => { setStep(1); setName(''); }}
                    className="px-4 py-2.5 rounded-xl text-sm text-gray-400 hover:text-white transition-colors"
                    style={{ background: '#252d45', border: '1px solid #2a3045' }}
                  >
                    ← Back
                  </button>
                  <button
                    onClick={handleHire}
                    disabled={!name.trim() || hiring}
                    className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                    style={{ background: `linear-gradient(135deg, ${selectedRole!.color}, ${selectedRole!.color}aa)` }}
                  >
                    {hiring ? (
                      <>
                        <span className="spin-slow inline-block">⚙️</span>
                        <span>Onboarding Agent...</span>
                      </>
                    ) : (
                      `Hire ${name || selectedRole!.name} →`
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
