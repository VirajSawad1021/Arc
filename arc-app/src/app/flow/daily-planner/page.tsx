'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus, Filter, Clock, Timer, BookOpen, RotateCcw, Calendar } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import TaskCard from '@/components/ui/TaskCard';
import Dialog from '@/components/ui/Dialog';

import { format } from 'date-fns';
import { getWeekDays, formatDateHeader, minutesToDuration } from '@/lib/utils';
import type { PlannerTask } from '@/types';

const AGENT_LABELS = ['Study Agent', 'Wellness Agent', 'Exam Agent', 'Planner Agent', 'Manual'];
const SUBJECT_TAGS = ['#physics', '#chemistry', '#math', '#cs', '#english', '#research', '#wellness', '#other'];

// ── Conflict detection ─────────────────────────────────────────────────────
function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function checkConflict(task: PlannerTask, allTasks: PlannerTask[]): boolean {
  if (task.isRestBlock) return false;
  const tStart = timeToMinutes(task.time);
  const tEnd = tStart + task.duration;
  return allTasks.some(
    other =>
      other.id !== task.id &&
      !other.isRestBlock &&
      timeToMinutes(other.time) < tEnd &&
      timeToMinutes(other.time) + other.duration > tStart
  );
}

// ── Mini Pomodoro ──────────────────────────────────────────────────────────
type PomMode = 'focus' | 'break';
const POM_DURATIONS: Record<PomMode, number> = { focus: 25 * 60, break: 5 * 60 };

function MiniPomodoro() {
  const [mode, setMode]       = useState<PomMode>('focus');
  const [time, setTime]       = useState(POM_DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const intervalRef           = useRef<ReturnType<typeof setInterval> | null>(null);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const advance = useCallback(() => {
    // switch mode at end of interval
    setTime(prev => {
      if (prev <= 1) {
        const next: PomMode = mode === 'focus' ? 'break' : 'focus';
        if (mode === 'focus') setSessions(s => s + 1);
        setMode(next);
        setRunning(false);
        return POM_DURATIONS[next];
      }
      return prev - 1;
    });
  }, [mode]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(advance, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, advance]);

  const reset = () => {
    setRunning(false);
    setTime(POM_DURATIONS[mode]);
  };

  const progress = ((POM_DURATIONS[mode] - time) / POM_DURATIONS[mode]) * 100;
  const accent   = mode === 'focus' ? '#5B4EFF' : '#22C55E';
  const bgRing   = mode === 'focus' ? '#EEF0FF' : '#F0FDF4';

  return (
    <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
      <div className="flex items-center gap-2 mb-3">
        <Timer size={13} style={{ color: accent }} />
        <h3 className="text-xs font-semibold text-[#1A1917]">Pomodoro</h3>
        <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full"
          style={{ background: bgRing, color: accent }}>
          {mode === 'focus' ? 'Focus' : 'Break'} · {sessions} done
        </span>
        <Link href="/flow/pomodoro" className="ml-auto text-[10px] text-[#5B4EFF] hover:underline">Full</Link>
      </div>

      {/* Ring */}
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-20 h-20">
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="34" fill="none" stroke="#F0EEE9" strokeWidth="6" />
            <circle
              cx="40" cy="40" r="34" fill="none"
              stroke={accent} strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 34}`}
              strokeDashoffset={`${2 * Math.PI * 34 * (1 - progress / 100)}`}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: bgRing, borderRadius: '50%' }}>
            <span className="text-base font-bold" style={{ color: accent }}>{fmt(time)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full">
          <button
            onClick={() => setRunning(r => !r)}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
            style={{ background: accent }}
          >
            {running ? 'Pause' : mode === 'focus' ? 'Start Focus' : 'Start Break'}
          </button>
          <button
            onClick={reset}
            className="w-7 h-7 rounded-lg border border-[#E8E5DF] flex items-center justify-center hover:bg-[#F3F1ED] transition-colors flex-shrink-0"
          >
            <RotateCcw size={11} className="text-[#9B9994]" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Mini Flashcard ─────────────────────────────────────────────────────────
const SEED_CARDS = [
  {
    q: 'What is the Heisenberg Uncertainty Principle?',
    a: 'Δx · Δp ≥ ℏ/2 — position and momentum cannot both be precisely known simultaneously.',
    deck: 'Physics',
  },
  {
    q: 'Define Big-O notation.',
    a: "Describes the upper bound (worst-case) of an algorithm's time or space complexity as input size grows.",
    deck: 'CS',
  },
  {
    q: "What is Newton's Second Law?",
    a: 'F = ma — Net force equals mass times acceleration.',
    deck: 'Physics',
  },
  {
    q: 'What does RNA stand for?',
    a: 'Ribonucleic Acid — carries genetic info from DNA to ribosomes for protein synthesis.',
    deck: 'Biology',
  },
];

function MiniFlashcard() {
  const [idx, setIdx]     = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card  = SEED_CARDS[idx % SEED_CARDS.length];
  const total = SEED_CARDS.length;

  const next = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFlipped(false);
    setTimeout(() => setIdx(i => (i + 1) % total), 150);
  };

  return (
    <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
      <div className="flex items-center gap-2 mb-3">
        <BookOpen size={13} className="text-[#EC4899]" />
        <h3 className="text-xs font-semibold text-[#1A1917]">Quick Review</h3>
        <span className="text-[9px] text-[#9B9994] ml-1">{idx + 1}/{total}</span>
        <Link href="/flow/flashcards" className="ml-auto text-[10px] text-[#5B4EFF] hover:underline">All decks</Link>
      </div>

      {/* Flip card */}
      <div
        className="flip-card w-full cursor-pointer select-none"
        onClick={() => setFlipped(f => !f)}
        style={{ height: 84 }}
      >
        <div className={`flip-card-inner ${flipped ? 'flipped' : ''}`} style={{ height: '100%' }}>
          <div className="flip-card-front bg-[#FDF2F8] rounded-lg flex items-center justify-center p-3 border border-[#EC4899]/20">
            <p className="text-xs text-center text-[#1A1917] font-medium leading-snug">
              {card.q}
            </p>
          </div>
          <div className="flip-card-back bg-[#F5F3FF] rounded-lg flex items-center justify-center p-3 border border-[#8B5CF6]/20">
            <p className="text-[10px] text-center text-[#6B6860] leading-relaxed">
              {card.a}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mt-2">
        <p className="text-[10px] text-[#9B9994]">
          {flipped ? 'Next?' : 'Tap to reveal'} · {card.deck}
        </p>
        <button
          onClick={next}
          className="text-[10px] text-[#5B4EFF] font-medium hover:underline"
        >
          Next →
        </button>
      </div>
    </div>
  );
}

export default function DailyPlannerPage() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [wellnessOverriding, setWellnessOverriding] = useState(false);
  const [overrideAdded, setOverrideAdded] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // New task form state
  const [newTitle, setNewTitle]       = useState('');
  const [newDate, setNewDate]         = useState(new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime]         = useState('09:00');
  const [newDuration, setNewDuration] = useState(30);
  const [newSubject, setNewSubject]   = useState('#other');
  const [newAgent, setNewAgent]       = useState('Manual');

  const baseDate = new Date();
  baseDate.setDate(baseDate.getDate() + weekOffset * 7);
  const weekDays = getWeekDays(baseDate);

  // Fetch tasks from API
  const fetchTasks = useCallback(() => {
    setLoading(true);
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => { setTasks(Array.isArray(res?.data) ? res.data : []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Fetch on week change (initial load included)
  useEffect(() => { fetchTasks(); }, [weekOffset, fetchTasks]);

  // Re-fetch when the tab becomes visible again (e.g. after agent adds an event)
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') fetchTasks(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [fetchTasks]);

  // Poll every 15 s so planner stays in sync with agent-created events
  useEffect(() => {
    const id = setInterval(fetchTasks, 15_000);
    return () => clearInterval(id);
  }, [fetchTasks]);


  // Show only Mon–Fri + Sat (6 days)
  const displayDays = weekDays.slice(0, 6);

  const tasksByDay = (dateStr: string) =>
    tasks.filter(t => t.date === dateStr).sort((a, b) => a.time.localeCompare(b.time));

  const totalHours = (dateStr: string) =>
    tasks.filter(t => t.date === dateStr && !t.isRestBlock)
      .reduce((sum, t) => sum + t.duration, 0);

  const syncToCalendar = async (date: string) => {
    setSyncingCalendar(true);
    setSyncMessage(null);
    try {
      const res = await fetch('/api/integrations/google-calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date }),
      }).then(r => r.json());

      if (res.error === 'MISSING_SCOPE' && res.authUrl) {
        window.open(res.authUrl, '_blank');
        setSyncMessage('Re-authorization required — follow the popup to grant Calendar access, then try again.');
      } else if (res.error) {
        setSyncMessage(`Error: ${res.message ?? res.error}`);
      } else {
        setSyncMessage(`✓ Synced ${res.synced} task${res.synced !== 1 ? 's' : ''} to Google Calendar`);
        setTimeout(() => setSyncMessage(null), 4000);
      }
    } catch {
      setSyncMessage('Network error — check your connection and try again.');
    } finally {
      setSyncingCalendar(false);
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const toggleTask = async (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const newCompleted = !task.completed;
    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: newCompleted } : t));
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: newCompleted }),
    }).catch(() => {});
  };

  const handleAddTask = async () => {
    if (!newTitle.trim()) return;
    const task: PlannerTask = {
      id: `manual-${Date.now()}`,
      title: newTitle.trim(),
      date: newDate,
      time: newTime,
      duration: newDuration,
      subject: newSubject,
      agent: (newAgent || 'manual') as PlannerTask['agent'],
      completed: false,
      isRestBlock: false,
      priority: 'important',
    };
    setTasks(prev => [...prev, task]);
    // Persist to API and update with server-assigned ID
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          date: task.date,
          time: task.time,
          duration: task.duration,
          subject: task.subject,
          agent: task.agent,
          priority: task.priority ?? 'important',
        }),
      });
      const json = await res.json().catch(() => ({}));
      const serverId: string | undefined = json?.data?.id;
      if (serverId) {
        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, id: serverId } : t));
      }
    } catch {}
    setNewTitle('');
    setNewDate(new Date().toISOString().slice(0, 10));
    setNewTime('09:00');
    setNewDuration(30);
    setNewSubject('#other');
    setAddTaskOpen(false);
  };

  const handleWellnessOverride = async () => {
    setWellnessOverriding(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await fetch('/api/wellness/override', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, time: '15:00' }),
      });
      const json = await res.json().catch(() => ({}));
      const task = json?.data?.task;
      const restBlock: PlannerTask = task ?? {
        id: `rest-${Date.now()}`,
        title: '🧘 Wellness Agent — Rest Block',
        date: today,
        time: '15:00',
        duration: 30,
        subject: '#wellness',
        agent: 'wellness',
        completed: false,
        isRestBlock: true,
        priority: 'urgent',
      };
      setTasks(prev => [...prev, restBlock]);
      setOverrideAdded(true);
      setTimeout(() => setOverrideAdded(false), 3000);
    } catch {
      setOverrideAdded(false);
    } finally {
      setWellnessOverriding(false);
    }
  };

  const weekLabel = (() => {
    const start = new Date(weekDays[0]);
    const end = new Date(weekDays[6]);
    return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
  })();

  return (
    <AppLayout>
      <div className="flex h-full">
        {/* Main planner area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <div className="flex items-center gap-4 px-6 py-4 border-b border-[#E8E5DF] bg-white flex-shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setWeekOffset(w => w - 1)}
                className="w-7 h-7 rounded-lg border border-[#E8E5DF] flex items-center justify-center hover:bg-[#F3F1ED] transition-colors"
              >
                <ChevronLeft size={14} className="text-[#6B6860]" />
              </button>
              <button
                onClick={() => setWeekOffset(w => w + 1)}
                className="w-7 h-7 rounded-lg border border-[#E8E5DF] flex items-center justify-center hover:bg-[#F3F1ED] transition-colors"
              >
                <ChevronRight size={14} className="text-[#6B6860]" />
              </button>
              <button
                onClick={() => setWeekOffset(0)}
                className="text-xs font-medium text-[#5B4EFF] bg-[#EEF0FF] rounded-full px-3 py-1 hover:bg-[#E0E0FF] transition-colors"
              >
                Today
              </button>
            </div>
            <span className="text-sm font-semibold text-[#1A1917]">{weekLabel}</span>
            <div className="ml-auto flex items-center gap-2">
              {syncMessage && (
                <span className={`text-xs px-2 py-1 rounded-lg ${syncMessage.startsWith('✓') ? 'text-[#16A34A] bg-[#F0FDF4]' : 'text-[#DC2626] bg-[#FEF2F2]'}`}>
                  {syncMessage}
                </span>
              )}
              <button
                onClick={() => {
                  const todayStr = weekDays.find(d => d === new Date().toISOString().slice(0, 10)) ?? weekDays[0];
                  syncToCalendar(todayStr);
                }}
                disabled={syncingCalendar}
                className="flex items-center gap-1.5 text-xs text-[#6B6860] border border-[#E8E5DF] rounded-lg px-3 py-1.5 hover:bg-[#F3F1ED] transition-colors disabled:opacity-50"
                title="Sync today's tasks to Google Calendar"
              >
                <Calendar size={12} className={syncingCalendar ? 'animate-spin' : ''} />
                {syncingCalendar ? 'Syncing…' : 'Sync Calendar'}
              </button>
              <button className="flex items-center gap-1.5 text-xs text-[#6B6860] border border-[#E8E5DF] rounded-lg px-3 py-1.5 hover:bg-[#F3F1ED] transition-colors">
                <Filter size={12} /> All Agents
              </button>
              <button
                onClick={() => setAddTaskOpen(true)}
                className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-lg px-3 py-1.5 hover:bg-[#4B3EEF] transition-colors"
              >
                <Plus size={12} /> Add Task
              </button>
            </div>
          </div>

          {/* Day columns */}
          <div className="flex-1 overflow-hidden flex">
            <div className="flex flex-1 overflow-x-auto">
              {displayDays.map((dateStr) => {
                const { weekday, day, isToday } = formatDateHeader(dateStr);
                const dayTasks = tasksByDay(dateStr);
                const hours = totalHours(dateStr);
                const completedCount = dayTasks.filter(t => t.completed && !t.isRestBlock).length;
                const totalCount = dayTasks.filter(t => !t.isRestBlock).length;

                return (
                  <div
                    key={dateStr}
                    className="flex flex-col border-r border-[#E8E5DF] min-w-[180px] flex-1"
                    style={{ backgroundColor: isToday ? '#FAFAFF' : '#FAFAF8' }}
                  >
                    {/* Day header */}
                    <div className={`px-3 py-3 border-b border-[#E8E5DF] flex-shrink-0 ${isToday ? 'bg-white' : ''}`}>
                      <div className="flex items-center gap-2">
                        <div className={`flex flex-col items-center w-9 h-9 rounded-full justify-center ${isToday ? 'bg-[#5B4EFF] text-white' : ''}`}>
                          <span className={`text-[9px] font-semibold uppercase ${isToday ? 'text-white/80' : 'text-[#9B9994]'}`}>{weekday}</span>
                          <span className={`text-sm font-bold leading-none ${isToday ? 'text-white' : 'text-[#1A1917]'}`}>{day}</span>
                        </div>
                        {dayTasks.length > 0 && (
                          <div className="flex-1 min-w-0">
                            <div className="h-1 bg-[#F0EEE9] rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: totalCount > 0 ? `${(completedCount / totalCount) * 100}%` : '0%',
                                  backgroundColor: '#22C55E',
                                }}
                              />
                            </div>
                            <p className="text-[9px] text-[#9B9994] mt-0.5">{completedCount}/{totalCount} done</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Tasks */}
                    <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-1.5">
                      {dayTasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-24 text-[#D4D0C8]">
                          <p className="text-[11px]">No tasks</p>
                        </div>
                      ) : (
                        dayTasks.map(task => (
                          <TaskCard key={task.id} task={task} onToggle={toggleTask} onDelete={handleDeleteTask} hasConflict={checkConflict(task, dayTasks)} />
                        ))
                      )}
                    </div>

                    {/* Day footer */}
                    <div className="px-3 py-2.5 border-t border-[#E8E5DF] bg-white flex-shrink-0">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[10px] text-[#9B9994]">
                          <Clock size={9} /> {minutesToDuration(hours)}
                        </span>
                        <span className={`text-[10px] font-medium rounded-full px-1.5 py-0.5 ${
                          hours > 360 ? 'text-[#EF4444] bg-[#FEF2F2]' :
                          hours > 240 ? 'text-[#F59E0B] bg-[#FFFBEB]' :
                          'text-[#22C55E] bg-[#F0FDF4]'
                        }`}>
                          {hours > 360 ? 'Heavy' : hours > 240 ? 'Moderate' : 'Light'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-56 flex-shrink-0 border-l border-[#E8E5DF] bg-[#F3F1ED] p-3 flex flex-col gap-3 overflow-y-auto">
          <MiniPomodoro />
          <MiniFlashcard />

          {/* Agent activity */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
            <h3 className="text-xs font-semibold text-[#1A1917] mb-3">Agent Status</h3>
            <div className="flex flex-col gap-2">
              {[
                { id: 'wellness', status: 'running' as const },
                { id: 'study', status: 'active' as const },
                { id: 'exam', status: 'idle' as const },
              ].map(({ id, status }) => {
                const { emoji, name, color } = { emoji: id === 'wellness' ? '🧘' : id === 'study' ? '📚' : '🎯', name: id === 'wellness' ? 'Wellness' : id === 'study' ? 'Study' : 'Exam', color: id === 'wellness' ? '#22C55E' : id === 'study' ? '#6366F1' : '#EC4899' };
                return (
                  <div key={id} className="flex items-center gap-2">
                    <span className="text-sm">{emoji}</span>
                    <span className="text-xs text-[#6B6860] flex-1">{name}</span>
                    <div className={`w-1.5 h-1.5 rounded-full ${status === 'running' ? 'bg-[#22C55E] animate-pulse' : status === 'active' ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`} />
                  </div>
                );
              })}
            </div>
            {/* Wellness override CTA */}
            <div className="mt-3 pt-3 border-t border-[#F0EEE8]">
              {overrideAdded ? (
                <p className="text-[10px] text-[#22C55E] font-semibold text-center">✓ Rest block inserted for today</p>
              ) : (
                <button
                  onClick={handleWellnessOverride}
                  disabled={wellnessOverriding}
                  className="w-full py-1.5 rounded-lg bg-[#22C55E]/10 text-[#22C55E] text-[10px] font-semibold hover:bg-[#22C55E]/20 disabled:opacity-50 transition-colors"
                >
                  {wellnessOverriding ? 'Adding…' : '🧘 Insert Rest Block Now'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Task Dialog */}
      <Dialog
        open={addTaskOpen}
        onOpenChange={setAddTaskOpen}
        title="Add Task"
        description="Manually add a task to your planner. Agent-generated tasks appear automatically."
        maxWidth="max-w-lg"
      >
        <div className="flex flex-col gap-3">
          {/* Title */}
          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Task name</label>
            <input
              autoFocus
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAddTask(); }}
              className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm text-[#1A1917] outline-none focus:border-[#5B4EFF]/50 focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all"
              placeholder="e.g. Review Chapter 5 — Thermodynamics"
            />
          </div>

          {/* Date + Time row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Date</label>
              <input
                type="date"
                value={newDate}
                onChange={e => setNewDate(e.target.value)}
                className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm text-[#6B6860] outline-none focus:border-[#5B4EFF]/50 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Start time</label>
              <input
                type="time"
                value={newTime}
                onChange={e => setNewTime(e.target.value)}
                className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm text-[#6B6860] outline-none focus:border-[#5B4EFF]/50 transition-all"
              />
            </div>
          </div>

          {/* Duration */}
          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center justify-between">
              Duration
              <span className="text-[#5B4EFF] font-bold">{newDuration} min</span>
            </label>
            <input
              type="range"
              min={15}
              max={240}
              step={15}
              value={newDuration}
              onChange={e => setNewDuration(+e.target.value)}
              className="w-full accent-[#5B4EFF] h-1.5 rounded-full"
            />
            <div className="flex justify-between text-[10px] text-[#9B9994] mt-1">
              <span>15 min</span><span>4 hr</span>
            </div>
          </div>

          {/* Subject tag */}
          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Subject tag</label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_TAGS.map(tag => (
                <button
                  key={tag}
                  onClick={() => setNewSubject(tag)}
                  className={`px-2.5 py-1 rounded-lg text-xs border transition-all ${newSubject === tag ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40'}`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-1">
            <button
              onClick={() => setAddTaskOpen(false)}
              className="px-4 py-2 text-sm border border-[#E8E5DF] rounded-xl text-[#6B6860] hover:bg-[#F3F1ED] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleAddTask}
              disabled={!newTitle.trim()}
              className="px-4 py-2 text-sm font-semibold bg-[#5B4EFF] text-white rounded-xl hover:bg-[#4840D4] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Add to Planner
            </button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  );
}
