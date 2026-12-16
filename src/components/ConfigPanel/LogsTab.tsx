import { useState } from 'react';
import type { Agent } from '../../data/agents';

interface Props { agent: Agent; }

type LogLevel = 'info' | 'success' | 'warn' | 'error';

interface LogEntry {
  time: string;
  level: LogLevel;
  message: string;
  detail?: string;
}

const LEVEL_COLORS: Record<LogLevel, string> = {
  info: '#60a5fa',
  success: '#4ade80',
  warn: '#fbbf24',
  error: '#f87171',
};

const LEVEL_LABELS: Record<LogLevel, string> = {
  info: 'INFO',
  success: 'OK  ',
  warn: 'WARN',
  error: 'ERR ',
};

const MOCK_LOGS: LogEntry[] = [
  { time: '14:32:01', level: 'success', message: 'Task completed: market_analysis_v3', detail: 'Duration: 12.4s · Tokens: 2,840' },
  { time: '14:31:48', level: 'info', message: 'Tool call: Google Search', detail: 'Query: "AI market trends 2025"' },
  { time: '14:31:45', level: 'info', message: 'Received input from Research Manager' },
  { time: '14:30:12', level: 'success', message: 'Memory context loaded', detail: '147 conversation chunks' },
  { time: '14:29:55', level: 'info', message: 'Agent initialized · Model: claude-sonnet' },
  { time: '14:15:33', level: 'warn', message: 'Rate limit warning: 80% of quota used' },
  { time: '14:10:02', level: 'error', message: 'Tool call failed: REST API', detail: 'Connection timeout after 30s · Retry 1/3' },
  { time: '14:10:35', level: 'success', message: 'Tool call retry succeeded: REST API' },
  { time: '13:55:10', level: 'info', message: 'Task started: competitor_analysis' },
  { time: '13:54:55', level: 'info', message: 'Workflow trigger received from Orchestrator' },
  { time: '13:20:14', level: 'success', message: 'Knowledge base query: 23 chunks retrieved', detail: 'Relevance score: 0.92' },
  { time: '12:45:02', level: 'error', message: 'Memory sync failed', detail: 'Network timeout — will retry in 60s' },
];

export default function LogsTab({}: Props) {
  const [filter, setFilter] = useState<LogLevel | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const filtered = MOCK_LOGS.filter(l => {
    if (filter !== 'all' && l.level !== filter) return false;
    if (search && !l.message.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Search logs..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg text-xs text-white outline-none"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        />
        <select
          value={filter}
          onChange={e => setFilter(e.target.value as LogLevel | 'all')}
          className="px-3 py-2 rounded-lg text-xs text-white outline-none"
          style={{ background: '#252d45', border: '1px solid #2a3045' }}
        >
          <option value="all">All</option>
          <option value="info">Info</option>
          <option value="success">Success</option>
          <option value="warn">Warn</option>
          <option value="error">Error</option>
        </select>
      </div>

      {/* Log count */}
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <span>{filtered.length} entries</span>
        <div className="flex gap-2">
          {(['info', 'success', 'warn', 'error'] as LogLevel[]).map(l => (
            <span key={l} style={{ color: LEVEL_COLORS[l] }}>
              {MOCK_LOGS.filter(e => e.level === l).length} {l}
            </span>
          ))}
        </div>
      </div>

      {/* Log entries */}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: '#0f1117', border: '1px solid #2a3045', fontFamily: 'ui-monospace, monospace' }}
      >
        {filtered.map((log, i) => (
          <div
            key={i}
            className="border-b last:border-0 cursor-pointer hover:bg-white/3 transition-colors"
            style={{ borderColor: '#1e2436' }}
            onClick={() => setExpanded(expanded === i ? null : i)}
          >
            <div className="flex items-start gap-2 px-3 py-2 text-xs">
              <span className="text-gray-600 flex-shrink-0">{log.time}</span>
              <span
                className="font-bold flex-shrink-0 w-8"
                style={{ color: LEVEL_COLORS[log.level] }}
              >
                {LEVEL_LABELS[log.level]}
              </span>
              <span className="text-gray-300 flex-1">{log.message}</span>
              {log.detail && <span className="text-gray-600 text-xs">▼</span>}
            </div>
            {expanded === i && log.detail && (
              <div
                className="px-3 py-2 text-xs border-t"
                style={{ background: '#1e2436', borderColor: '#2a3045', color: '#9ca3af' }}
              >
                {log.detail}
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        className="w-full py-2 rounded-lg text-xs text-gray-500 hover:text-gray-300 transition-colors"
        style={{ background: '#252d45', border: '1px solid #2a3045' }}
      >
        Export Logs
      </button>
    </div>
  );
}
