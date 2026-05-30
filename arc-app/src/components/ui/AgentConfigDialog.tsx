'use client';
import { useState } from 'react';
import { Zap, Bell, Clock, Sliders } from 'lucide-react';
import Dialog from '@/components/ui/Dialog';
import type { Agent } from '@/types';

interface AgentConfigDialogProps {
  agent: Agent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave?: (config: AgentConfig) => void;
}

interface AgentConfig {
  frequency: string;
  autoRun: boolean;
  notifyOnComplete: boolean;
  priorityBias: number;
  maxTasksPerDay: number;
}

const DEFAULT_CONFIG: AgentConfig = {
  frequency: 'daily',
  autoRun: true,
  notifyOnComplete: true,
  priorityBias: 3,
  maxTasksPerDay: 5,
};

export default function AgentConfigDialog({ agent, open, onOpenChange, onSave }: AgentConfigDialogProps) {
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    onSave?.(config);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onOpenChange(false);
    }, 900);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Configure ${agent.name}`}
      description="Tune how this agent behaves and when it runs."
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {/* Run frequency */}
        <div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#1A1917] mb-2">
            <Clock size={13} className="text-[#5B4EFF]" />
            Run Frequency
          </label>
          <div className="flex gap-2 flex-wrap">
            {['hourly', 'daily', 'weekly', 'on-demand'].map(f => (
              <button
                key={f}
                onClick={() => setConfig(c => ({ ...c, frequency: f }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all capitalize
                  ${config.frequency === f
                    ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]'
                    : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40 hover:text-[#5B4EFF]'
                  }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Max tasks per day */}
        <div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#1A1917] mb-2">
            <Sliders size={13} className="text-[#5B4EFF]" />
            Max tasks agent generates per day
            <span className="ml-auto text-[#5B4EFF] font-bold">{config.maxTasksPerDay}</span>
          </label>
          <input
            type="range"
            min={1}
            max={20}
            value={config.maxTasksPerDay}
            onChange={e => setConfig(c => ({ ...c, maxTasksPerDay: +e.target.value }))}
            className="w-full accent-[#5B4EFF] h-1.5 rounded-full"
          />
          <div className="flex justify-between text-[10px] text-[#9B9994] mt-1">
            <span>1</span><span>20</span>
          </div>
        </div>

        {/* Priority bias */}
        <div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#1A1917] mb-2">
            <Zap size={13} className="text-[#5B4EFF]" />
            Priority bias
            <span className="ml-auto text-[#5B4EFF] font-bold capitalize">
              {['', 'Low', 'Below average', 'Balanced', 'Above average', 'High'][config.priorityBias]}
            </span>
          </label>
          <input
            type="range"
            min={1}
            max={5}
            value={config.priorityBias}
            onChange={e => setConfig(c => ({ ...c, priorityBias: +e.target.value }))}
            className="w-full accent-[#5B4EFF] h-1.5 rounded-full"
          />
          <div className="flex justify-between text-[10px] text-[#9B9994] mt-1">
            <span>Low</span><span>High</span>
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-3">
          {[
            { key: 'autoRun' as const, icon: <Zap size={13} />, label: 'Auto-run on schedule', desc: 'Agent runs automatically without manual trigger' },
            { key: 'notifyOnComplete' as const, icon: <Bell size={13} />, label: 'Notify on completion', desc: 'Send notification when agent finishes a task batch' },
          ].map(({ key, icon, label, desc }) => (
            <div key={key} className="flex items-center gap-3 p-3 rounded-xl bg-[#F9F8F6] border border-[#E8E5DF]">
              <span className="text-[#5B4EFF]">{icon}</span>
              <div className="flex-1">
                <p className="text-xs font-semibold text-[#1A1917]">{label}</p>
                <p className="text-[10px] text-[#9B9994]">{desc}</p>
              </div>
              <button
                role="switch"
                aria-checked={config[key]}
                onClick={() => setConfig(c => ({ ...c, [key]: !c[key] }))}
                className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0
                  ${config[key] ? 'bg-[#5B4EFF]' : 'bg-[#D4D0C8]'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${config[key] ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>
          ))}
        </div>

        {/* Save */}
        <div className="flex justify-end pt-1">
          <button
            onClick={handleSave}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${saved ? 'bg-[#22C55E] text-white' : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4]'}`}
          >
            {saved ? '✓ Saved' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
