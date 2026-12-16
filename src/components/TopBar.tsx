import { motion } from 'framer-motion';

interface Props {
  agentCount: number;
  activeCount: number;
  totalCost: number;
  onHireAgent: () => void;
}

export default function TopBar({ agentCount, activeCount, totalCost, onHireAgent }: Props) {
  return (
    <div
      className="flex items-center px-4 h-12 flex-shrink-0 gap-4"
      style={{ background: '#1a1f2e', borderBottom: '1px solid #2a3045' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #a855f7)' }}
        >
          🏢
        </div>
        <span className="pixel-font text-xs text-white">AI Office</span>
      </div>

      <div className="w-px h-5 bg-gray-700" />

      {/* Company stats */}
      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-green-400 pulse-dot" />
          <span className="text-gray-400">
            <span className="text-white font-semibold">{activeCount}</span>/{agentCount} agents active
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-gray-400">
          <span>💰</span>
          <span><span className="text-yellow-400 font-semibold">${totalCost.toFixed(2)}</span> today</span>
        </div>
        <div className="hidden md:flex items-center gap-1.5 text-gray-400">
          <span>⚡</span>
          <span><span className="text-purple-400 font-semibold">1,249</span> tasks/day</span>
        </div>
      </div>

      <div className="flex-1" />

      {/* Right side actions */}
      <div className="flex items-center gap-2">
        {/* Status indicator */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs"
          style={{ background: '#4ade8022', border: '1px solid #4ade8044' }}
        >
          <div className="w-1.5 h-1.5 rounded-full bg-green-400 pulse-dot" />
          <span className="text-green-400">All Systems Online</span>
        </div>

        {/* Notification bell */}
        <button
          className="relative w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/5 transition-colors"
          style={{ border: '1px solid #2a3045' }}
        >
          <span className="text-sm">🔔</span>
          <div
            className="absolute top-1 right-1 w-2 h-2 rounded-full text-white flex items-center justify-center"
            style={{ background: '#ef4444', fontSize: '8px' }}
          >
          </div>
        </button>

        {/* Hire agent button */}
        <motion.button
          onClick={onHireAgent}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #a855f7)' }}
        >
          <span>+</span>
          <span>Hire Agent</span>
        </motion.button>
      </div>
    </div>
  );
}
