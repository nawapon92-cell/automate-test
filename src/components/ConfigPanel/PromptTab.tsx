import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props {
  agent: Agent;
  onUpdate: (agent: Agent) => void;
}

const TEMPLATES = [
  { name: 'Research Expert', prompt: 'You are a thorough research analyst. Always cite sources, provide data-backed insights, and structure findings clearly.' },
  { name: 'Content Creator', prompt: 'You are a skilled content writer who creates engaging, SEO-optimized content that resonates with the target audience.' },
  { name: 'Sales Pro', prompt: 'You are a persuasive sales representative focused on understanding customer needs and guiding them to the right solution.' },
  { name: 'Support Agent', prompt: 'You are a helpful customer support agent. Always be empathetic, patient, and solution-focused.' },
];

const VERSION_HISTORY = [
  { version: 'v3 (current)', date: '2h ago', changes: 'Added tone guidelines' },
  { version: 'v2', date: '1d ago', changes: 'Expanded scope' },
  { version: 'v1', date: '3d ago', changes: 'Initial prompt' },
];

export default function PromptTab({ agent, onUpdate }: Props) {
  const [prompt, setPrompt] = useState(agent.prompt);
  const [testing, setTesting] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const handleTest = async () => {
    if (!testInput.trim()) return;
    setTesting(true);
    await new Promise(r => setTimeout(r, 1500));
    setTestOutput(`[Simulated Response]\n\nBased on your prompt configuration, ${agent.name} would process "${testInput}" and provide a detailed analysis. The response would follow the defined guidelines and tone.\n\n✓ Prompt is valid\n✓ No conflicting instructions detected\n✓ Estimated tokens: ~${Math.floor(Math.random() * 500 + 200)}`);
    setTesting(false);
  };

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const tokenEst = Math.ceil(wordCount * 1.3);

  return (
    <div className="space-y-4">
      {/* Template selector */}
      <div>
        <div className="text-xs text-gray-400 mb-2">Quick Templates</div>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map(t => (
            <button
              key={t.name}
              onClick={() => setPrompt(t.prompt)}
              className="text-left p-2 rounded-lg text-xs transition-all hover:border-purple-500"
              style={{ background: '#252d45', border: '1px solid #2a3045', color: '#9ca3af' }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt editor */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <div className="text-xs text-gray-400">System Prompt</div>
          <div className="text-xs text-gray-500">{wordCount} words · ~{tokenEst} tokens</div>
        </div>
        <textarea
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          rows={8}
          className="w-full rounded-xl p-3 text-sm text-gray-200 outline-none resize-none transition-colors"
          style={{
            background: '#0f1117',
            border: '1px solid #2a3045',
            fontFamily: 'ui-monospace, monospace',
            lineHeight: '1.6',
          }}
          placeholder="Write the system prompt for this agent..."
        />
      </div>

      {/* Version history toggle */}
      <button
        onClick={() => setShowHistory(!showHistory)}
        className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1 transition-colors"
      >
        <span>🕐</span>
        <span>Version History ({VERSION_HISTORY.length})</span>
        <span>{showHistory ? '▲' : '▼'}</span>
      </button>

      {showHistory && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="rounded-xl overflow-hidden"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        >
          {VERSION_HISTORY.map((v, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-3 border-b last:border-0 text-xs"
              style={{ borderColor: '#2a3045' }}
            >
              <div>
                <div className="text-white">{v.version}</div>
                <div className="text-gray-500">{v.changes}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500">{v.date}</span>
                {i > 0 && (
                  <button className="text-purple-400 hover:text-purple-300">Restore</button>
                )}
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* Prompt testing */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-3">🧪 Test Prompt</div>
        <input
          type="text"
          placeholder="Enter test input message..."
          value={testInput}
          onChange={e => setTestInput(e.target.value)}
          className="w-full px-3 py-2 rounded-lg text-sm text-white outline-none mb-2"
          style={{ background: '#1e2436', border: '1px solid #2a3045' }}
          onKeyDown={e => e.key === 'Enter' && handleTest()}
        />
        <button
          onClick={handleTest}
          disabled={testing || !testInput.trim()}
          className="w-full py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
          style={{ background: agent.color + '33', color: agent.color, border: `1px solid ${agent.color}44` }}
        >
          {testing ? '⏳ Testing...' : '▶ Run Test'}
        </button>

        {testOutput && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 p-3 rounded-lg text-xs text-gray-300"
            style={{ background: '#1e2436', border: '1px solid #2a3045', whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}
          >
            {testOutput}
          </motion.div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onUpdate({ ...agent, prompt })}
          className="flex-1 py-2.5 rounded-xl font-semibold text-sm transition-all hover:opacity-90"
          style={{ background: `linear-gradient(135deg, ${agent.color}, ${agent.color}aa)`, color: 'white' }}
        >
          Save Prompt
        </button>
        <button
          onClick={() => setPrompt(agent.prompt)}
          className="px-4 py-2.5 rounded-xl text-sm text-gray-400 hover:text-gray-200 transition-colors"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
