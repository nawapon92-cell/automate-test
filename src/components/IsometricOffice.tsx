import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Agent } from '../data/agents';

interface Props {
  agents: Agent[];
  selectedAgent: Agent | null;
  onSelectAgent: (agent: Agent) => void;
}

const STATUS_COLORS: Record<string, string> = {
  working: '#4ade80',
  waiting: '#fbbf24',
  idle: '#60a5fa',
  error: '#f87171',
};

const STATUS_LABELS: Record<string, string> = {
  working: '⚡ Working',
  waiting: '⏳ Waiting',
  idle: '💤 Idle',
  error: '❌ Error',
};

// Pixel art employee renderer on canvas
function drawPixelEmployee(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  status: string,
  bobOffset: number,
  initial: string
) {
  const yo = Math.sin(bobOffset) * 3;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 28, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = color;
  ctx.fillRect(x - 10, y - 20 + yo, 20, 24);

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(x - 8, y - 36 + yo, 16, 16);

  // Eyes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 5, y - 32 + yo, 3, 3);
  ctx.fillRect(x + 2, y - 32 + yo, 3, 3);

  // Mouth
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 3, y - 26 + yo, 6, 2);

  // Legs
  ctx.fillStyle = '#374151';
  ctx.fillRect(x - 9, y + 4 + yo, 8, 10);
  ctx.fillRect(x + 1, y + 4 + yo, 8, 10);

  // Status dot
  const sc = STATUS_COLORS[status] || '#60a5fa';
  ctx.fillStyle = sc;
  ctx.beginPath();
  ctx.arc(x + 12, y - 38 + yo, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f1117';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Initial letter
  ctx.fillStyle = 'white';
  ctx.font = 'bold 10px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(initial, x, y - 4 + yo);
}

// Draw isometric floor tile
function drawIsoTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fillColor: string,
  strokeColor: string
) {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();
  ctx.moveTo(x, y - hh);
  ctx.lineTo(x + hw, y);
  ctx.lineTo(x, y + hh);
  ctx.lineTo(x - hw, y);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Draw isometric desk
function drawDesk(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  // Desk top
  ctx.fillStyle = '#78716c';
  ctx.fillRect(x - 22, y - 10, 44, 18);
  // Monitor
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 12, y - 22, 24, 14);
  ctx.fillStyle = color + '66';
  ctx.fillRect(x - 10, y - 20, 20, 10);
  // Monitor stand
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(x - 2, y - 8, 4, 6);
}

// Draw workflow connection
function drawConnection(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  active: boolean,
  dashOffset: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);

  const cpx = (x1 + x2) / 2;
  const cpy = Math.min(y1, y2) - 30;
  ctx.quadraticCurveTo(cpx, cpy, x2, y2);

  ctx.strokeStyle = active ? 'rgba(168,85,247,0.8)' : 'rgba(168,85,247,0.25)';
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -dashOffset;
  ctx.stroke();
  ctx.restore();
}

export default function IsometricOffice({ agents, selectedAgent, onSelectAgent }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const frameRef = useRef(0);
  const [hoveredAgent, setHoveredAgent] = useState<Agent | null>(null);
  const [tooltip, setTooltip] = useState({ x: 0, y: 0, visible: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      frameRef.current += 0.05;
      const frame = frameRef.current;

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#0f1520');
      grad.addColorStop(1, '#0a0f1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Draw floor tiles (isometric grid)
      const tileW = 80;
      const tileH = 40;
      const cols = 12;
      const rows = 8;
      const startX = W / 2;
      const startY = 80;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = startX + (col - row) * (tileW / 2);
          const y = startY + (col + row) * (tileH / 2);

          const isDark = (row + col) % 2 === 0;
          const fill = isDark ? '#1a2035' : '#1e2540';
          const stroke = '#252d45';

          drawIsoTile(ctx, x, y, tileW - 2, tileH - 2, fill, stroke);
        }
      }

      // Grid lines overlay
      ctx.strokeStyle = 'rgba(99,102,241,0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= cols; i++) {
        ctx.beginPath();
        ctx.moveTo(startX + (i - 0) * (tileW / 2), startY + i * (tileH / 2));
        ctx.lineTo(startX + (i - rows) * (tileW / 2), startY + (i + rows) * (tileH / 2));
        ctx.stroke();
      }

      // Draw department labels
      const departments = [
        { name: 'RESEARCH', x: 180, y: 100, color: '#60a5fa' },
        { name: 'CONTENT', x: 360, y: 80, color: '#a855f7' },
        { name: 'MEDIA', x: 540, y: 110, color: '#4ade80' },
        { name: 'SALES', x: 220, y: 270, color: '#34d399' },
        { name: 'SUPPORT', x: 400, y: 240, color: '#818cf8' },
        { name: 'FINANCE', x: 580, y: 265, color: '#fbbf24' },
      ];

      departments.forEach(dept => {
        ctx.font = '8px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillStyle = dept.color + '44';
        ctx.fillText(dept.name, dept.x, dept.y);
      });

      // Draw workflow connections
      const connectionPairs = [
        ['research-001', 'writer-001'],
        ['writer-001', 'voice-001'],
        ['voice-001', 'video-001'],
        ['video-001', 'publisher-001'],
        ['sales-001', 'support-001'],
      ];

      connectionPairs.forEach(([from, to]) => {
        const a1 = agents.find(a => a.id === from);
        const a2 = agents.find(a => a.id === to);
        if (!a1 || !a2) return;
        const active = a1.status === 'working';
        drawConnection(ctx, a1.x + 160, a1.y - 10, a2.x + 160, a2.y - 10, active, frame * 10);
      });

      // Draw desks then agents
      agents.forEach(agent => {
        const ax = agent.x + 160;
        const ay = agent.y;
        drawDesk(ctx, ax, ay + 10, agent.color);
      });

      // Draw agents
      agents.forEach(agent => {
        const ax = agent.x + 160;
        const ay = agent.y;

        const isSelected = selectedAgent?.id === agent.id;
        const isHovered = hoveredAgent?.id === agent.id;

        // Selection ring
        if (isSelected || isHovered) {
          ctx.beginPath();
          ctx.arc(ax, ay - 10, 28, 0, Math.PI * 2);
          ctx.strokeStyle = isSelected ? agent.color : agent.color + '88';
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.setLineDash([5, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        drawPixelEmployee(ctx, ax, ay - 10, agent.color, agent.status, frame + agent.x * 0.1, agent.avatar);

        // Progress bar under agent
        if (agent.status === 'working') {
          const bw = 44;
          const bx = ax - bw / 2;
          const by = ay + 18;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = agent.color;
          ctx.fillRect(bx, by, (bw * agent.progress) / 100, 4);
        }

        // Name label
        ctx.fillStyle = 'rgba(15,21,35,0.85)';
        const nameW = 80;
        ctx.fillRect(ax - nameW / 2, ay + 24, nameW, 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '9px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(agent.name.split(' ')[0], ax, ay + 36);
      });

      // Decorative elements: plants, coffee machines
      const decorations = [
        { x: 780, y: 90, emoji: '🌿' },
        { x: 820, y: 180, emoji: '☕' },
        { x: 100, y: 240, emoji: '🌱' },
        { x: 700, y: 300, emoji: '🖨️' },
      ];
      decorations.forEach(d => {
        ctx.font = '20px serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.emoji, d.x, d.y);
      });

      // Ambient particles
      for (let i = 0; i < 6; i++) {
        const px = 150 + Math.sin(frame * 0.7 + i * 1.2) * 300 + i * 100;
        const py = 80 + Math.cos(frame * 0.5 + i * 0.8) * 40;
        const alpha = (Math.sin(frame + i) + 1) / 2;
        ctx.fillStyle = `rgba(168,85,247,${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [agents, selectedAgent, hoveredAgent]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let found: Agent | null = null;
    for (const agent of agents) {
      const ax = agent.x + 160;
      const ay = agent.y - 10;
      const dx = mx - ax;
      const dy = my - ay;
      if (Math.sqrt(dx * dx + dy * dy) < 28) {
        found = agent;
        break;
      }
    }
    setHoveredAgent(found);
    if (found) {
      setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, visible: true });
    } else {
      setTooltip(t => ({ ...t, visible: false }));
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    for (const agent of agents) {
      const ax = agent.x + 160;
      const ay = agent.y - 10;
      const dx = mx - ax;
      const dy = my - ay;
      if (Math.sqrt(dx * dx + dy * dy) < 28) {
        onSelectAgent(agent);
        return;
      }
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        width={960}
        height={480}
        className="w-full h-full cursor-pointer"
        style={{ display: 'block' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => { setHoveredAgent(null); setTooltip(t => ({ ...t, visible: false })); }}
        onClick={handleClick}
      />

      {/* Tooltip */}
      <AnimatePresence>
        {tooltip.visible && hoveredAgent && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute pointer-events-none z-10"
            style={{ left: tooltip.x + 16, top: tooltip.y - 60 }}
          >
            <div
              className="rounded-lg p-3 text-xs min-w-[160px]"
              style={{ background: '#1a1f2e', border: `1px solid ${hoveredAgent.color}44` }}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-base">{hoveredAgent.emoji}</span>
                <span className="font-semibold text-white">{hoveredAgent.name}</span>
              </div>
              <div className="text-gray-400">{hoveredAgent.role}</div>
              <div className="flex items-center gap-1 mt-1">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ background: STATUS_COLORS[hoveredAgent.status] }}
                />
                <span style={{ color: STATUS_COLORS[hoveredAgent.status] }}>
                  {STATUS_LABELS[hoveredAgent.status]}
                </span>
              </div>
              <div className="text-gray-500 mt-1 truncate max-w-[150px]">{hoveredAgent.task}</div>
              <div className="text-gray-500 mt-1">Click to configure →</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 flex gap-3">
        {Object.entries(STATUS_LABELS).map(([k, v]) => (
          <div key={k} className="flex items-center gap-1.5 text-xs text-gray-400">
            <div className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[k] }} />
            <span>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
