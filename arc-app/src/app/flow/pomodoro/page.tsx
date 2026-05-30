'use client';
import { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, ChevronDown, AlertTriangle, X, Check } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import AgentBadge from '@/components/ui/AgentBadge';
import { useWellness } from '@/hooks/useWellness';
import type { PlannerTask } from '@/types';
import Link from 'next/link';

type Mode = 'focus' | 'short-break' | 'long-break';
const MODE_LABELS: Record<Mode, string> = { focus: 'Focus', 'short-break': 'Short Break', 'long-break': 'Long Break' };
const MODE_COLORS: Record<Mode, string> = { focus: '#5B4EFF', 'short-break': '#22C55E', 'long-break': '#3B82F6' };
const DEFAULT_DURATIONS: Record<Mode, number> = { focus: 25, 'short-break': 5, 'long-break': 15 };

const SUBJECT_COLOR_MAP: [string, string][] = [
  ['physics', '#6366F1'], ['chemistry', '#EC4899'], ['math', '#F59E0B'],
  ['biology', '#22C55E'], ['cs', '#14B8A6'], ['ml', '#5B4EFF'],
  ['english', '#3B82F6'], ['research', '#8B5CF6'],
];
function subjectColor(subject: string): string {
  const s = (subject ?? 'study').toLowerCase();
  for (const [key, col] of SUBJECT_COLOR_MAP) { if (s.startsWith(key) || s.includes(key)) return col; }
  const PALETTE = ['#5B4EFF', '#EC4899', '#F59E0B', '#14B8A6', '#8B5CF6', '#EF4444', '#22C55E', '#0EA5E9'];
  return PALETTE[s.charCodeAt(0) % PALETTE.length];
}

export default function PomodoroPage() {
  const [mode, setMode] = useState<Mode>('focus');
  const [durations, setDurations] = useState<Record<Mode, number>>({ focus: 25, 'short-break': 5, 'long-break': 15 });
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionNum, setSessionNum] = useState(1);
  const [linkedTask, setLinkedTask] = useState<PlannerTask | null>(null);
  const [showTaskPicker, setShowTaskPicker] = useState(false);
  const [availableTasks, setAvailableTasks] = useState<PlannerTask[]>([]);
  const [showWellnessAlert, setShowWellnessAlert] = useState(false);
  const [sessions, setSessions] = useState<{ id: string; number: number; taskTitle: string; subject: string; duration: number; completedAt: string; }[]>([]);
  const wellness = useWellness();

  // Fetch today's tasks for the task picker
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    fetch(`/api/tasks?date=${today}`)
      .then(r => r.json())
      .then(res => { if (Array.isArray(res?.data)) setAvailableTasks(res.data.filter((t: PlannerTask) => !t.isRestBlock)); })
      .catch(() => {});
  }, []);

  // Show the banner whenever the burnout score crosses into high risk
  useEffect(() => {
    if (wellness.isHighRisk && !wellness.loading) {
      setShowWellnessAlert(true);
    }
  }, [wellness.isHighRisk, wellness.loading]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            setRunning(false);
            // Log session
            if (mode === 'focus') {
              const currentTask = linkedTask;
              setSessions(prev => [...prev, {
                id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                number: sessionNum,
                taskTitle: currentTask?.title ?? 'Focus session',
                subject: currentTask?.subject ?? 'study',
                duration: durations[mode],
                completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }]);
              setSessionNum(n => n + 1);
              // Mark linked task complete in DB so analytics picks it up
              if (currentTask?.id) {
                fetch(`/api/tasks/${currentTask.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ completed: true }),
                }).catch(() => {});
              }
            }
            return durations[mode] * 60;
          }
          return s - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, mode]);

  const setModeAndReset = (m: Mode) => {
    setMode(m);
    setSeconds(durations[m] * 60);
    setRunning(false);
  };

  const total = durations[mode] * 60;
  const progress = ((total - seconds) / total) * 100;
  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const r = 80;
  const circ = 2 * Math.PI * r;
  const offset = circ - (progress / 100) * circ;
  const color = MODE_COLORS[mode];

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl mx-auto">
        <h1 className="text-xl font-bold text-[#1A1917] mb-1">Pomodoro</h1>
        <p className="text-sm text-[#9B9994] mb-6">Deep focus sessions linked to your planner tasks</p>

        {/* Wellness banner — shown when burnout ≥ 70 % */}
        {showWellnessAlert && (
          <div className={`mb-6 flex items-start gap-3 rounded-xl px-4 py-3 border ${
            wellness.isCritical
              ? 'bg-[#FEF2F2] border-[#EF4444]/30'
              : 'bg-[#FFFBEB] border-[#F59E0B]/30'
          }`}>
            <AlertTriangle size={16} className={`flex-shrink-0 mt-0.5 ${
              wellness.isCritical ? 'text-[#EF4444]' : 'text-[#F59E0B]'
            }`} />
            <div className="flex-1">
              <p className="text-sm font-medium text-[#1A1917]">
                {wellness.isCritical ? '🚨 Critical Load Detected' : '🧘 Wellness Agent Recommendation'}
              </p>
              <p className="text-xs text-[#6B6860] mt-0.5">
                {wellness.advice ||
                  `Your burnout score is at ${wellness.burnoutPct}%. ${
                    wellness.isCritical
                      ? 'Stop studying and take a proper break now.'
                      : 'Consider a 20-minute rest before your next focus session.'
                  }`}
              </p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/flow/daily-planner"
                className={`text-xs font-semibold text-white rounded-lg px-3 py-1.5 ${
                  wellness.isCritical ? 'bg-[#EF4444] hover:bg-[#DC2626]' : 'bg-[#F59E0B] hover:bg-[#D97706]'
                }`}
              >
                Schedule Rest
              </Link>
              <button onClick={() => setShowWellnessAlert(false)} className="text-[#9B9994] hover:text-[#6B6860]">
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-[1fr_280px] gap-6">
          {/* Timer area */}
          <div className="flex flex-col items-center">
            {/* Linked task */}
            <div className="w-full bg-white rounded-xl border border-[#E8E5DF] p-4 mb-6">
              <p className="text-[11px] text-[#9B9994] font-medium uppercase tracking-wide mb-2">Linked Task</p>
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  {linkedTask ? (
                    <>
                      <p className="text-sm font-semibold text-[#1A1917]">{linkedTask.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {linkedTask.subject && (
                          <span className="text-[10px] text-[#9B9994]">#{linkedTask.subject}</span>
                        )}
                        <AgentBadge agentId={linkedTask.agent} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-[#9B9994]">No task linked — click Change to pick one</p>
                  )}
                </div>
                <div className="relative">
                  <button
                    onClick={() => setShowTaskPicker(p => !p)}
                    className="flex items-center gap-1 text-xs border border-[#E8E5DF] rounded-lg px-2.5 py-1.5 text-[#6B6860] hover:bg-[#F3F1ED]"
                  >
                    Change <ChevronDown size={11} />
                  </button>
                  {showTaskPicker && (
                    <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-[#E8E5DF] rounded-xl shadow-lg z-50 overflow-hidden">
                      <div className="px-3 py-2 border-b border-[#F0EEE9]">
                        <p className="text-[11px] font-semibold text-[#1A1917]">Today&apos;s tasks</p>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        <button
                          onClick={() => { setLinkedTask(null); setShowTaskPicker(false); }}
                          className="w-full text-left px-3 py-2 text-xs text-[#9B9994] hover:bg-[#F3F1ED]"
                        >
                          — No task —
                        </button>
                        {availableTasks.map(t => (
                          <button
                            key={t.id}
                            onClick={() => { setLinkedTask(t); setShowTaskPicker(false); }}
                            className="w-full text-left px-3 py-2 hover:bg-[#F3F1ED] flex items-center justify-between gap-2"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-[#1A1917] truncate">{t.title}</p>
                              {t.subject && <p className="text-[10px] text-[#9B9994]">#{t.subject}</p>}
                            </div>
                            {linkedTask?.id === t.id && <Check size={12} className="text-[#5B4EFF] flex-shrink-0" />}
                          </button>
                        ))}
                        {availableTasks.length === 0 && (
                          <p className="px-3 py-3 text-xs text-[#9B9994] text-center">No tasks today</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Mode toggle */}
            <div className="flex gap-1 bg-[#F0EEE9] rounded-xl p-1 mb-8">
              {(['focus', 'short-break', 'long-break'] as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => setModeAndReset(m)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: mode === m ? 'white' : 'transparent',
                    color: mode === m ? MODE_COLORS[m] : '#9B9994',
                    boxShadow: mode === m ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            {/* Circular timer */}
            <div className="relative flex items-center justify-center mb-6" style={{ width: 200, height: 200 }}>
              <svg width="200" height="200" style={{ position: 'absolute', transform: 'rotate(-90deg)' }}>
                <circle cx="100" cy="100" r={r} fill="none" stroke="#F0EEE9" strokeWidth="8" />
                <circle
                  cx="100" cy="100" r={r} fill="none"
                  stroke={color} strokeWidth="8"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div className="flex flex-col items-center z-10">
                <span className="text-4xl font-bold text-[#1A1917] tabular-nums">{fmt(seconds)}</span>
                <span className="text-sm text-[#9B9994] mt-1">{MODE_LABELS[mode]}</span>
                <span className="text-xs text-[#D4D0C8] mt-0.5">Session {sessionNum} of 4</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3 mb-8">
              <button
                onClick={() => { setSeconds(durations[mode] * 60); setRunning(false); }}
                className="w-10 h-10 rounded-full border border-[#E8E5DF] flex items-center justify-center hover:bg-[#F3F1ED] transition-colors"
              >
                <RotateCcw size={16} className="text-[#6B6860]" />
              </button>
              <button
                onClick={() => setRunning(r => !r)}
                className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg transition-all hover:scale-105 active:scale-95"
                style={{ backgroundColor: color, boxShadow: `0 0 0 6px ${color}20` }}
              >
                {running ? <Pause size={24} /> : <Play size={24} />}
              </button>
              <div className="w-10 h-10" />
            </div>

            {/* Config */}
            <div className="w-full bg-white rounded-xl border border-[#E8E5DF] p-4">
              <p className="text-[11px] text-[#9B9994] font-medium uppercase tracking-wide mb-3">Session Config</p>
              <div className="grid grid-cols-3 gap-3">
                {(['focus', 'short-break', 'long-break'] as Mode[]).map((m) => (
                  <div key={m} className="text-center">
                    <p className="text-[10px] text-[#9B9994] mb-1">{MODE_LABELS[m]}</p>
              <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => setDurations(d => { const v = Math.max(1, d[m] - 1); const next = { ...d, [m]: v }; if (m === mode) { setSeconds(v * 60); setRunning(false); } return next; })}
                        className="text-[#9B9994] hover:text-[#1A1917] w-5 h-5 flex items-center justify-center"
                      >−</button>
                      <span className="text-sm font-bold text-[#1A1917] w-6 text-center">{durations[m]}</span>
                      <button
                        onClick={() => setDurations(d => { const v = Math.min(90, d[m] + 1); const next = { ...d, [m]: v }; if (m === mode) { setSeconds(v * 60); setRunning(false); } return next; })}
                        className="text-[#9B9994] hover:text-[#1A1917] w-5 h-5 flex items-center justify-center"
                      >+</button>
                    </div>
                    <p className="text-[9px] text-[#9B9994]">min</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-[#F0EEE9]">
                <p className="text-[10px] text-[#5B4EFF] flex items-center gap-1">
                  ✨ Cognitive Fingerprint override: Your peak window is 35 min — adjusted automatically
                </p>
              </div>
            </div>
          </div>

          {/* Session log */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-[#E8E5DF]">
              <h3 className="text-sm font-semibold text-[#1A1917]">Today&apos;s Sessions</h3>
              <p className="text-[11px] text-[#22C55E] mt-0.5">
                ✓ {sessions.reduce((s, x) => s + x.duration, 0)} min focused across {new Set(sessions.map(s => s.subject)).size} subjects
              </p>
            </div>
            <div className="divide-y divide-[#F0EEE9]">
              {sessions.map((s) => (
                <div key={s.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: subjectColor(s.subject) }}>
                      <span className="text-white text-[9px] font-bold">{s.number}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#1A1917] truncate">{s.taskTitle}</p>
                      <p className="text-[10px] text-[#9B9994]">#{s.subject} · {s.duration} min</p>
                    </div>
                    <span className="text-[10px] text-[#9B9994] flex-shrink-0">{s.completedAt}</span>
                  </div>
                </div>
              ))}
              {sessions.length === 0 && (
                <div className="px-4 py-8 text-center text-[#9B9994] text-xs">
                  No sessions yet today. Start your first focus block!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
