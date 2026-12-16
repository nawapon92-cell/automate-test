import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface Props { agent: Agent; }

const MOCK_FILES = [
  { name: 'Company Handbook.pdf', size: '2.4 MB', type: 'pdf', updated: '2d ago', chunks: 234 },
  { name: 'Product Specs.docx', size: '840 KB', type: 'docx', updated: '5d ago', chunks: 89 },
  { name: 'FAQ Database.md', size: '124 KB', type: 'md', updated: '1d ago', chunks: 45 },
];

const FILE_ICONS: Record<string, string> = { pdf: '📄', docx: '📝', md: '📃', txt: '📋' };
const FILE_COLORS: Record<string, string> = { pdf: '#ef4444', docx: '#3b82f6', md: '#8b5cf6', txt: '#6b7280' };

export default function KnowledgeTab({ agent }: Props) {
  const [files, setFiles] = useState(MOCK_FILES);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const totalSize = '3.3 MB';
  const totalChunks = files.reduce((s, f) => s + f.chunks, 0);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    const newFiles = dropped.map(f => ({
      name: f.name,
      size: `${(f.size / 1024).toFixed(0)} KB`,
      type: f.name.split('.').pop() || 'txt',
      updated: 'just now',
      chunks: Math.floor(Math.random() * 100 + 20),
    }));
    setFiles(prev => [...prev, ...newFiles]);
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Files', value: files.length, emoji: '📁' },
          { label: 'Total Size', value: totalSize, emoji: '💽' },
          { label: 'Chunks', value: totalChunks, emoji: '🧩' },
        ].map(s => (
          <div
            key={s.label}
            className="rounded-xl p-3 text-center"
            style={{ background: '#252d45', border: '1px solid #2a3045' }}
          >
            <div className="text-lg">{s.emoji}</div>
            <div className="font-bold text-sm text-white">{s.value}</div>
            <div className="text-xs text-gray-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className="rounded-xl p-6 text-center cursor-pointer transition-all"
        style={{
          background: dragging ? agent.color + '11' : '#252d45',
          border: `2px dashed ${dragging ? agent.color : '#2a3045'}`,
        }}
      >
        <div className="text-3xl mb-2">📂</div>
        <div className="text-sm text-gray-300 mb-1">
          {dragging ? 'Drop files here' : 'Drag & drop files'}
        </div>
        <div className="text-xs text-gray-500">PDF, DOCX, MD, TXT supported</div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.md,.txt"
          className="hidden"
          onChange={e => {
            const uploaded = Array.from(e.target.files || []);
            const newFiles = uploaded.map(f => ({
              name: f.name,
              size: `${(f.size / 1024).toFixed(0)} KB`,
              type: f.name.split('.').pop() || 'txt',
              updated: 'just now',
              chunks: Math.floor(Math.random() * 100 + 20),
            }));
            setFiles(prev => [...prev, ...newFiles]);
          }}
        />
      </div>

      {/* File list */}
      <div>
        <div className="text-xs text-gray-400 mb-2">Knowledge Base Files</div>
        <div className="space-y-2">
          <AnimatePresence>
            {files.map((file, i) => (
              <motion.div
                key={file.name + i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="flex items-center gap-3 rounded-xl p-3"
                style={{ background: '#252d45', border: '1px solid #2a3045' }}
              >
                <span
                  className="text-xl"
                  style={{ color: FILE_COLORS[file.type] || '#6b7280' }}
                >
                  {FILE_ICONS[file.type] || '📄'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-white truncate">{file.name}</div>
                  <div className="text-xs text-gray-500">{file.size} · {file.chunks} chunks · {file.updated}</div>
                </div>
                <button
                  onClick={() => setFiles(prev => prev.filter((_, idx) => idx !== i))}
                  className="text-gray-600 hover:text-red-400 transition-colors text-xs"
                >
                  ✕
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Search */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-2">Test Knowledge Search</div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ask a question..."
            className="flex-1 px-3 py-2 rounded-lg text-xs text-white outline-none"
            style={{ background: '#1e2436', border: '1px solid #2a3045' }}
          />
          <button
            className="px-3 py-2 rounded-lg text-xs font-semibold transition-all"
            style={{ background: agent.color + '33', color: agent.color }}
          >
            Search
          </button>
        </div>
      </div>
    </div>
  );
}
