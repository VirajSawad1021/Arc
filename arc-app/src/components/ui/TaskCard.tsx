'use client';
import { Check, Clock, Trash2 } from 'lucide-react';
import type { PlannerTask } from '@/types';
import { getAgentInfo, getSubjectColor, minutesToDuration } from '@/lib/utils';

interface TaskCardProps {
  task: PlannerTask;
  onToggle?: (id: string) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
  hasConflict?: boolean;
}

export default function TaskCard({ task, onToggle, onDelete, compact = false, hasConflict = false }: TaskCardProps) {
  const agent = getAgentInfo(task.agent);

  if (task.isRestBlock) {
    return (
      <div className="rounded-lg px-3 py-2 flex items-center gap-2 border border-dashed border-[#22C55E]/40 bg-[#F0FDF4]">
        <span className="text-base">🧘</span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-[#16A34A]">{task.title}</p>
          <p className="text-[10px] text-[#22C55E]">{minutesToDuration(task.duration)} · Wellness Agent</p>
        </div>
        <span className="text-[10px] text-[#9B9994]">{task.time}</span>
      </div>
    );
  }

  return (
    <div
      className={`group rounded-lg px-3 py-2.5 border transition-all cursor-pointer hover:shadow-sm ${
        hasConflict
          ? 'bg-[#FEF2F2] border-[#EF4444]/50 ring-2 ring-[#EF4444]/30'
          : task.completed
          ? 'bg-[#F8F7F4] border-[#E8E5DF] opacity-60'
          : task.isNew
          ? 'bg-white border-[#5B4EFF]/30 shadow-sm ring-1 ring-[#5B4EFF]/20'
          : 'bg-white border-[#E8E5DF] hover:border-[#D4D0C8]'
      }`}
      style={task.isNew && !hasConflict ? { animation: 'pulse-glow 2s ease 3' } : undefined}
      title={hasConflict ? '⚠️ Time conflict with another task' : undefined}
    >
      <div className="flex items-start gap-2">
        <button
          onClick={() => onToggle?.(task.id)}
          className={`mt-0.5 w-4 h-4 rounded-full border flex-shrink-0 flex items-center justify-center transition-all ${
            task.completed
              ? 'bg-[#22C55E] border-[#22C55E]'
              : 'border-[#D4D0C8] hover:border-[#5B4EFF]'
          }`}
        >
          {task.completed && <Check size={10} strokeWidth={3} className="text-white" />}
        </button>

        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium leading-snug ${task.completed ? 'line-through text-[#9B9994]' : 'text-[#1A1917]'}`}>
            {task.title}
          </p>

          {!compact && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {/* Agent badge */}
              <span
                className="inline-flex items-center gap-0.5 rounded-full text-[10px] font-medium px-1.5 py-0.5"
                style={{ backgroundColor: agent.bg, color: agent.color }}
              >
                <span>{agent.emoji}</span>
              </span>

              {/* Subject */}
              {task.subject && (
                <span
                  className="text-[10px] font-medium rounded-full px-1.5 py-0.5"
                  style={{
                    backgroundColor: getSubjectColor(task.subject) + '18',
                    color: getSubjectColor(task.subject),
                  }}
                >
                  #{task.subject}
                </span>
              )}

              {/* Duration */}
              <span className="flex items-center gap-0.5 text-[10px] text-[#9B9994]">
                <Clock size={9} />
                {minutesToDuration(task.duration)}
              </span>

              {task.isNew && (
                <span className="text-[10px] font-semibold text-[#5B4EFF] bg-[#EEF0FF] px-1.5 py-0.5 rounded-full">
                  new
                </span>
              )}
            </div>
          )}
        </div>

        <span className="text-[10px] text-[#9B9994] flex-shrink-0">
          {task.time}
        </span>
        {onDelete && (
          <button
            onClick={e => { e.stopPropagation(); onDelete(task.id); }}
            className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[#FEE2E2] text-[#9B9994] hover:text-[#EF4444]"
            title="Delete task"
          >
            <Trash2 size={11} />
          </button>
        )}
      </div>
    </div>
  );
}
