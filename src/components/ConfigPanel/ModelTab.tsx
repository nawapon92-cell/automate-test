import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Agent } from '../../data/agents';

interface ModelDef {
  id: string;
  name: string;
  provider: string;
  emoji: string;
  speed: number;
  quality: number;
}

interface Props {
  agent: Agent;
  models: ModelDef[];
  onUpdate: (agent: Agent) => void;
}

const Slider = ({
  label, value, min, max, step, onChange, color, format
}: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; color: string; format?: (v: number) => string;
}) => (
  <div className="mb-4">
    <div className="flex justify-between text-xs mb-2">
      <span className="text-gray-400">{label}</span>
      <span style={{ color }}>{format ? format(value) : value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
      style={{
        background: `linear-gradient(to right, ${color} 0%, ${color} ${((value - min) / (max - min)) * 100}%, #252d45 ${((value - min) / (max - min)) * 100}%, #252d45 100%)`,
      }}
    />
    <div className="flex justify-between text-xs text-gray-600 mt-1">
      <span>{min}</span>
      <span>{max}</span>
    </div>
  </div>
);

export default function ModelTab({ agent, models, onUpdate }: Props) {
  const [selectedModel, setSelectedModel] = useState(agent.model);
  const [temperature, setTemperature] = useState(agent.temperature);
  const [maxTokens, setMaxTokens] = useState(agent.maxTokens);
  const [customEndpoint, setCustomEndpoint] = useState('');

  const handleSave = () => {
    onUpdate({ ...agent, model: selectedModel, temperature, maxTokens });
  };


  return (
    <div className="space-y-4">
      <div className="text-xs text-gray-400 mb-2">Select AI Model</div>

      {/* Model grid */}
      <div className="grid grid-cols-1 gap-2">
        {models.map(model => {
          const isSelected = selectedModel === model.name;
          return (
            <motion.button
              key={model.id}
              onClick={() => setSelectedModel(model.name)}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="w-full text-left rounded-xl p-3 transition-all"
              style={{
                background: isSelected ? agent.color + '22' : '#252d45',
                border: `1px solid ${isSelected ? agent.color + '66' : '#2a3045'}`,
              }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">{model.emoji}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white">{model.name}</span>
                    {isSelected && (
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{ background: agent.color + '33', color: agent.color }}
                      >
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">{model.provider}</div>
                </div>
                {model.id !== 'custom' && (
                  <div className="text-right">
                    <div className="text-xs text-gray-400">Speed {model.speed}%</div>
                    <div className="text-xs text-gray-400">Quality {model.quality}%</div>
                  </div>
                )}
              </div>

              {model.id !== 'custom' && isSelected && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>Speed</span><span>{model.speed}%</span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden" style={{ background: '#1e2436' }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${model.speed}%`, background: '#4ade80' }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>Quality</span><span>{model.quality}%</span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden" style={{ background: '#1e2436' }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${model.quality}%`, background: '#60a5fa' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {model.id === 'custom' && isSelected && (
                <div className="mt-2">
                  <input
                    type="text"
                    placeholder="https://api.example.com/v1"
                    value={customEndpoint}
                    onChange={e => setCustomEndpoint(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs text-white outline-none"
                    style={{ background: '#1e2436', border: '1px solid #2a3045' }}
                  />
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Advanced settings */}
      <div className="rounded-xl p-4" style={{ background: '#252d45', border: '1px solid #2a3045' }}>
        <div className="text-xs text-gray-400 mb-4">Advanced Settings</div>

        <Slider
          label="Temperature"
          value={temperature}
          min={0}
          max={2}
          step={0.1}
          onChange={setTemperature}
          color="#f59e0b"
          format={v => v.toFixed(1)}
        />

        <Slider
          label="Max Tokens"
          value={maxTokens}
          min={256}
          max={32768}
          step={256}
          onChange={setMaxTokens}
          color="#a855f7"
          format={v => v >= 1000 ? `${(v / 1000).toFixed(1)}K` : `${v}`}
        />

        <Slider
          label="Context Length"
          value={128}
          min={8}
          max={200}
          step={8}
          onChange={() => {}}
          color="#60a5fa"
          format={v => `${v}K`}
        />
      </div>

      <button
        onClick={handleSave}
        className="w-full py-2.5 rounded-xl font-semibold text-sm transition-all hover:opacity-90"
        style={{ background: `linear-gradient(135deg, ${agent.color}, ${agent.color}aa)`, color: 'white' }}
      >
        Save Model Settings
      </button>
    </div>
  );
}
