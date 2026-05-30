'use client';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Plus, RefreshCw, ArrowRight, GripVertical, Trash2, X, Check, Calendar, ChevronDown } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { getAgentInfo, getSubjectColor, minutesToDuration } from '@/lib/utils';
import type { PlannerTask } from '@/types';

const SUBJECT_TAGS = ['physics', 'chemistry', 'math', 'cs', 'english', 'research', 'wellness', 'other'];

type Quadrant = 'urgent-important' | 'important' | 'urgent' | 'neither';

const QUADRANT_CONFIG: Record<Quadrant, {
  label: string; sub: string; emoji: string; color: string; bg: string; border: string; dropBorder: string;
}> = {
  'urgent-important': { label: 'Do Now', sub: 'Urgent + Important', emoji: '🔴', color: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5', dropBorder: '#EF4444' },
  'important':        { label: 'Schedule', sub: 'Important, Not Urgent', emoji: '🟡', color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A', dropBorder: '#F59E0B' },
  'urgent':           { label: 'Minimize', sub: 'Urgent, Not Important', emoji: '🟠', color: '#F97316', bg: '#FFF7ED', border: '#FDBA74', dropBorder: '#F97316' },
  'neither':          { label: 'Eliminate', sub: 'Neither', emoji: '⚪', color: '#9B9994', bg: '#F9FAFB', border: '#E5E7EB', dropBorder: '#9B9994' },
};

const VALID_QUADRANTS: Quadrant[] = ['urgent-important', 'important', 'urgent', 'neither'];

const seedTasks = (tasks: PlannerTask[]): Record<Quadrant, PlannerTask[]> => {
  const q: Record<Quadrant, PlannerTask[]> = { 'urgent-important': [], 'important': [], 'urgent': [], 'neither': [] };
  tasks.forEach(t => {
    const quad = VALID_QUADRANTS.includes(t.priority as Quadrant) ? (t.priority as Quadrant) : 'important';
    q[quad].push({ ...t, priority: quad });
  });
  return q;
};

interface DragState { taskId: string; from: Quadrant }

export default function EisenhowerPage() {
  const [quadrants, setQuadrants] = useState<Record<Quadrant, PlannerTask[]>>({
    'urgent-important': [], important: [], urgent: [], neither: [],
  });
  const [completed, setCompleted] = useState<PlannerTask[]>([]);
  const [dragging, setDragging]   = useState<DragState | null>(null);
  const [dragOver, setDragOver]   = useState<Quadrant | null>(null);

  // Add-task dialog state
  const [addOpen, setAddOpen]           = useState(false);
  const [addQuadrant, setAddQuadrant]   = useState<Quadrant>('important');
  const [addTitle, setAddTitle]         = useState('');
  const [addDate, setAddDate]           = useState(new Date().toISOString().slice(0, 10));
  const [addTime, setAddTime]           = useState('09:00');
  const [addDuration, setAddDuration]   = useState(30);
  const [addSubject, setAddSubject]     = useState('other');
  const [addCalSync, setAddCalSync]     = useState(false);
  const [adding, setAdding]             = useState(false);

  // Sync feedback
  const [syncing, setSyncing]           = useState(false);
  const [syncMsg, setSyncMsg]           = useState<{ text: string; ok: boolean } | null>(null);
  const [bulkSyncing, setBulkSyncing]   = useState(false);

  const showMsg = (text: string, ok: boolean) => {
    setSyncMsg({ text, ok });
    setTimeout(() => setSyncMsg(null), 4000);
  };

  // ── Fetch tasks ────────────────────────────────────────────────────────
  const fetchTasks = useCallback(() => {
    setSyncing(true);
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => {
        const raw: PlannerTask[] = Array.isArray(res?.data) ? res.data : [];
        const allTasks = raw.filter(t => !t.isRestBlock);
        setQuadrants(allTasks.length > 0 ? seedTasks(allTasks) : { 'urgent-important': [], important: [], urgent: [], neither: [] });
      })
      .catch(() => {})
      .finally(() => setSyncing(false));
  }, []);

  // Load tasks from API, fall back to seed if empty
  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const toggleTask = async (quad: Quadrant, taskId: string) => {
    const task = quadrants[quad].find(t => t.id === taskId);
    if (!task) return;
    const newCompleted = !task.completed;
    const updated = { ...task, completed: newCompleted };
    setQuadrants(prev => ({ ...prev, [quad]: prev[quad].map(t => t.id === taskId ? updated : t) }));
    if (newCompleted) setCompleted(prev => [updated, ...prev]);
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: newCompleted }),
    }).catch(() => {});
  };

  // ── Delete task ────────────────────────────────────────────────────────
  const deleteTask = async (quad: Quadrant, taskId: string) => {
    setQuadrants(prev => ({ ...prev, [quad]: prev[quad].filter(t => t.id !== taskId) }));
    await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' }).catch(() => {});
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleDragStart = (e: any, taskId: string, from: Quadrant) => {
    setDragging({ taskId, from });
    if (e?.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, quad: Quadrant) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(quad);
  };

  const handleDrop = async (e: React.DragEvent, to: Quadrant) => {
    e.preventDefault();
    if (!dragging || dragging.from === to) { setDragOver(null); setDragging(null); return; }
    const task = quadrants[dragging.from].find(t => t.id === dragging.taskId);
    if (!task) { setDragOver(null); setDragging(null); return; }
    setQuadrants(prev => ({
      ...prev,
      [dragging.from]: prev[dragging.from].filter(t => t.id !== dragging.taskId),
      [to]: [...prev[to], { ...task, priority: to }],
    }));
    setDragging(null);
    setDragOver(null);
    await fetch(`/api/tasks/${dragging.taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: to }),
    }).catch(() => {});
  };

  const totalAgentTasks = Object.values(quadrants).flat().filter(t => t.agent !== 'manual').length;
  const totalTasks      = Object.values(quadrants).flat().length;

  // ── Open add dialog ─────────────────────────────────────────────────
  const openAdd = (quad: Quadrant) => {
    setAddQuadrant(quad);
    setAddTitle('');
    setAddDate(new Date().toISOString().slice(0, 10));
    setAddTime('09:00');
    setAddDuration(30);
    setAddSubject('other');
    setAddCalSync(false);
    setAddOpen(true);
  };

  // ── Save new task ────────────────────────────────────────────────────
  const handleAddTask = async () => {
    if (!addTitle.trim()) return;
    setAdding(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: addTitle.trim(),
          date: addDate,
          time: addTime,
          duration: addDuration,
          subject: addSubject,
          priority: addQuadrant,
          agent: 'manual',
        }),
      }).then(r => r.json());

      if (res?.data) {
        const newTask: PlannerTask = { ...res.data, priority: addQuadrant };
        setQuadrants(prev => ({ ...prev, [addQuadrant]: [...prev[addQuadrant], newTask] }));
        setAddOpen(false);

        if (addCalSync) {
          const calRes = await fetch('/api/integrations/google-calendar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: addDate }),
          }).then(r => r.json());

          if (calRes.error === 'MISSING_SCOPE' && calRes.authUrl) {
            window.open(calRes.authUrl, '_blank');
            showMsg('Task added. Calendar re-auth required — check the popup.', false);
          } else if (calRes.error) {
            showMsg(`Task added to planner. Calendar sync failed: ${calRes.message ?? calRes.error}`, false);
          } else {
            showMsg(`✓ Task added to planner + synced to Google Calendar`, true);
          }
        } else {
          showMsg('✓ Task added — visible in Daily Planner immediately', true);
        }
      } else {
        showMsg(`Failed: ${res?.error ?? 'unknown error'}`, false);
      }
    } catch {
      showMsg('Network error — task may not have saved', false);
    } finally {
      setAdding(false);
    }
  };

  // ── Bulk Google Calendar sync ────────────────────────────────────────
  const bulkCalendarSync = async () => {
    setBulkSyncing(true);
    const today = new Date().toISOString().slice(0, 10);
    try {
      const calRes = await fetch('/api/integrations/google-calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today }),
      }).then(r => r.json());

      if (calRes.error === 'MISSING_SCOPE' && calRes.authUrl) {
        window.open(calRes.authUrl, '_blank');
        showMsg('Re-authorization required — follow the popup then try again.', false);
      } else if (calRes.error) {
        showMsg(`Calendar sync failed: ${calRes.message ?? calRes.error}`, false);
      } else {
        showMsg(`✓ Synced ${calRes.synced} task${calRes.synced !== 1 ? 's' : ''} to Google Calendar`, true);
      }
    } catch {
      showMsg('Network error during calendar sync', false);
    } finally {
      setBulkSyncing(false);
    }
  };

  return (
    <AppLayout>
      <div className="p-6 h-full flex flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Eisenhower Matrix</h1>
            <p className="text-[11px] text-[#9B9994] mt-0.5">
              {totalTasks} tasks ({totalAgentTasks} from agents) · Drag cards between quadrants to reprioritize
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchTasks}
              disabled={syncing}
              className="flex items-center gap-1.5 text-xs border border-[#E8E5DF] rounded-lg px-3 py-1.5 text-[#6B6860] hover:bg-[#F3F1ED] disabled:opacity-50"
            >
              <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing…' : 'Sync Agents'}
            </button>
            <button
              onClick={bulkCalendarSync}
              disabled={bulkSyncing}
              className="flex items-center gap-1.5 text-xs border border-[#E8E5DF] rounded-lg px-3 py-1.5 text-[#6B6860] hover:bg-[#F3F1ED] disabled:opacity-50"
            >
              <Calendar size={12} className={bulkSyncing ? 'animate-spin' : ''} />
              {bulkSyncing ? 'Syncing…' : 'Sync Calendar'}
            </button>
            <button
              onClick={() => openAdd('important')}
              className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-lg px-3 py-1.5 hover:bg-[#4B3EEF]"
            >
              <Plus size={12} /> Add Task
            </button>
          </div>
        </div>

        {/* Toast */}
        <AnimatePresence>
          {syncMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className={`mb-3 shrink-0 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium border ${
                syncMsg.ok
                  ? 'bg-[#F0FDF4] border-[#22C55E]/30 text-[#16A34A]'
                  : 'bg-[#FEF2F2] border-[#EF4444]/30 text-[#DC2626]'
              }`}
            >
              {syncMsg.ok ? <Check size={12} /> : <X size={12} />}
              {syncMsg.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2×2 grid */}
        <div className="grid grid-cols-2 gap-3 flex-1 min-h-0">
          {(Object.entries(QUADRANT_CONFIG) as [Quadrant, typeof QUADRANT_CONFIG[Quadrant]][]).map(([quad, cfg]) => {
            const tasks = quadrants[quad];
            const agentCount = tasks.filter(t => t.agent !== 'manual').length;
            const isOver = dragOver === quad;

            return (
              <div
                key={quad}
                className="rounded-xl border-2 overflow-hidden flex flex-col transition-all duration-150"
                style={{
                  borderColor: isOver ? cfg.dropBorder : cfg.border,
                  backgroundColor: cfg.bg,
                  boxShadow: isOver ? `inset 0 0 0 2px ${cfg.dropBorder}30` : undefined,
                }}
                onDragOver={e => handleDragOver(e, quad)}
                onDragLeave={() => setDragOver(null)}
                onDrop={e => handleDrop(e, quad)}
              >
                {/* Header */}
                <div className="px-4 py-3 border-b" style={{ borderColor: cfg.border }}>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{cfg.emoji}</span>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold" style={{ color: cfg.color }}>{cfg.label}</h3>
                        <span className="text-[10px] font-medium rounded-full px-1.5 py-0.5 bg-white/60" style={{ color: cfg.color }}>{tasks.length}</span>
                        {isOver && <span className="text-[9px] font-semibold animate-pulse" style={{ color: cfg.dropBorder }}>Drop here →</span>}
                      </div>
                      <p className="text-[10px]" style={{ color: cfg.color + 'AA' }}>{cfg.sub}</p>
                    </div>
                    {/* Per-quadrant add */}
                    <button
                      onClick={() => openAdd(quad)}
                      className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-70 transition-opacity shrink-0"
                      style={{ backgroundColor: cfg.color + '20', color: cfg.color }}
                      title={`Add task to ${cfg.label}`}
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                  <p className="text-[9px] mt-1" style={{ color: cfg.color + '99' }}>{agentCount} tasks from agents</p>
                </div>

                {/* Tasks */}
                <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 min-h-[80px]">
                  {tasks.length === 0 && (
                    <div
                      className="flex items-center justify-center h-14 border-2 border-dashed rounded-lg transition-colors"
                      style={{ borderColor: isOver ? cfg.dropBorder : cfg.border }}
                    >
                      <p className="text-[10px]" style={{ color: isOver ? cfg.color : '#D4D0C8' }}>
                        {isOver ? 'Release to move here' : 'Drop tasks here'}
                      </p>
                    </div>
                  )}
                  <AnimatePresence mode="popLayout">
                    {tasks.map(task => {
                      const agent = getAgentInfo(task.agent);
                      const isDraggingThis = dragging?.taskId === task.id;
                      return (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: isDraggingThis ? 0.35 : 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
                          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                          draggable
                          onDragStart={e => handleDragStart(e, task.id, quad)}
                          onDragEnd={() => { setDragging(null); setDragOver(null); }}
                          className={`bg-white rounded-lg border border-[#E8E5DF] px-3 py-2.5 flex items-start gap-2 group hover:shadow-sm cursor-grab active:cursor-grabbing select-none ${task.completed ? 'opacity-50' : ''}`}
                        >
                          <GripVertical size={11} className="text-[#D4D0C8] flex-shrink-0 mt-0.5 group-hover:text-[#9B9994] transition-colors" />
                          <button
                            onClick={e => { e.stopPropagation(); toggleTask(quad, task.id); }}
                            className={`w-3.5 h-3.5 rounded-full border flex-shrink-0 mt-0.5 flex items-center justify-center transition-all ${task.completed ? 'bg-[#22C55E] border-[#22C55E]' : 'border-[#D4D0C8] hover:border-[#5B4EFF]'}`}
                          >
                            {task.completed && <span className="text-white text-[7px]">✓</span>}
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className={`text-[11px] font-medium leading-snug ${task.completed ? 'line-through text-[#9B9994]' : 'text-[#1A1917]'}`}>{task.title}</p>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: agent.bg, color: agent.color }}>{agent.emoji}</span>
                              {task.subject && (
                                <span className="text-[9px] rounded-full px-1 py-0.5" style={{ backgroundColor: getSubjectColor(task.subject) + '18', color: getSubjectColor(task.subject) }}>#{task.subject}</span>
                              )}
                              <span className="text-[9px] text-[#9B9994] flex items-center gap-0.5"><Clock size={7} /> {minutesToDuration(task.duration)}</span>
                              {task.date && <span className="text-[9px] text-[#9B9994]">{task.date}</span>}
                            </div>
                          </div>
                          {/* Delete */}
                          <button
                            onClick={e => { e.stopPropagation(); deleteTask(quad, task.id); }}
                            className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[#FEE2E2] text-[#9B9994] hover:text-[#EF4444]"
                            title="Delete task"
                          >
                            <Trash2 size={10} />
                          </button>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom bar */}
        <div className="flex-shrink-0 mt-3 flex items-center justify-between">
          <span className="text-xs text-[#9B9994]">
            ✓ Completed: {completed.length} · Tip: drag cards between quadrants to reprioritize
          </span>
          <button
            onClick={fetchTasks}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#5B4EFF] bg-[#EEF0FF] rounded-lg px-4 py-2 hover:bg-[#E0E0FF]"
          >
            Sync to Planner <ArrowRight size={12} />
          </button>
        </div>
      </div>

      {/* ── Add Task Dialog ── */}
      <AnimatePresence>
        {addOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 z-40"
              onClick={() => setAddOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
            >
              <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-xl w-full max-w-md pointer-events-auto">
                {/* Dialog header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#F0EEE9]">
                  <div>
                    <h3 className="text-sm font-bold text-[#1A1917]">Add Task</h3>
                    <p className="text-[11px] text-[#9B9994] mt-0.5">Saves to planner + Eisenhower Matrix instantly</p>
                  </div>
                  <button onClick={() => setAddOpen(false)} className="text-[#9B9994] hover:text-[#1A1917]"><X size={16} /></button>
                </div>

                {/* Form */}
                <div className="px-5 py-4 flex flex-col gap-3">
                  {/* Title */}
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Task title *</label>
                    <input
                      type="text"
                      value={addTitle}
                      onChange={e => setAddTitle(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddTask()}
                      placeholder="e.g. Review Chapter 5 notes"
                      className="w-full rounded-xl border border-[#E8E5DF] px-3 py-2 text-sm text-[#1A1917] outline-none focus:ring-1 focus:ring-[#5B4EFF]/30 focus:border-[#5B4EFF]/50"
                      autoFocus
                    />
                  </div>

                  {/* Quadrant */}
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Quadrant</label>
                    <div className="relative">
                      <select
                        value={addQuadrant}
                        onChange={e => setAddQuadrant(e.target.value as Quadrant)}
                        className="w-full rounded-xl border border-[#E8E5DF] px-3 py-2 text-sm text-[#1A1917] outline-none focus:ring-1 focus:ring-[#5B4EFF]/30 appearance-none bg-white pr-8"
                      >
                        {VALID_QUADRANTS.map(q => (
                          <option key={q} value={q}>{QUADRANT_CONFIG[q].emoji} {QUADRANT_CONFIG[q].label} — {QUADRANT_CONFIG[q].sub}</option>
                        ))}
                      </select>
                      <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9994] pointer-events-none" />
                    </div>
                  </div>

                  {/* Date + Time */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Date</label>
                      <input type="date" value={addDate} onChange={e => setAddDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E8E5DF] px-3 py-2 text-sm text-[#1A1917] outline-none focus:ring-1 focus:ring-[#5B4EFF]/30" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Time</label>
                      <input type="time" value={addTime} onChange={e => setAddTime(e.target.value)}
                        className="w-full rounded-xl border border-[#E8E5DF] px-3 py-2 text-sm text-[#1A1917] outline-none focus:ring-1 focus:ring-[#5B4EFF]/30" />
                    </div>
                  </div>

                  {/* Duration + Subject */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Duration (min)</label>
                      <div className="flex items-center gap-1.5 border border-[#E8E5DF] rounded-xl px-3 py-2">
                        <button onClick={() => setAddDuration(d => Math.max(5, d - 5))} className="text-[#9B9994] hover:text-[#1A1917] font-bold">−</button>
                        <span className="flex-1 text-center text-sm font-medium text-[#1A1917]">{addDuration}</span>
                        <button onClick={() => setAddDuration(d => Math.min(480, d + 5))} className="text-[#9B9994] hover:text-[#1A1917] font-bold">+</button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6B6860] block mb-1">Subject</label>
                      <div className="relative">
                        <select value={addSubject} onChange={e => setAddSubject(e.target.value)}
                          className="w-full rounded-xl border border-[#E8E5DF] px-3 py-2 text-sm text-[#1A1917] outline-none focus:ring-1 focus:ring-[#5B4EFF]/30 appearance-none bg-white pr-8">
                          {SUBJECT_TAGS.map(s => <option key={s} value={s}>#{s}</option>)}
                        </select>
                        <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9994] pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Google Calendar toggle */}
                  <button
                    onClick={() => setAddCalSync(v => !v)}
                    className={`flex items-center gap-2.5 w-full rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                      addCalSync
                        ? 'border-[#5B4EFF]/40 bg-[#F5F3FF] text-[#5B4EFF]'
                        : 'border-[#E8E5DF] bg-white text-[#6B6860] hover:bg-[#F3F1ED]'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${addCalSync ? 'bg-[#5B4EFF]' : 'border border-[#D4D0C8]'}`}>
                      {addCalSync && <Check size={10} className="text-white" />}
                    </div>
                    <Calendar size={12} />
                    Also sync to Google Calendar
                  </button>
                </div>

                {/* Dialog footer */}
                <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#F0EEE9]">
                  <button onClick={() => setAddOpen(false)} className="text-xs text-[#6B6860] hover:text-[#1A1917] px-3 py-2">Cancel</button>
                  <button
                    onClick={handleAddTask}
                    disabled={!addTitle.trim() || adding}
                    className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-4 py-2 hover:bg-[#4B3EEF] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {adding ? <RefreshCw size={11} className="animate-spin" /> : <Plus size={11} />}
                    {adding ? 'Adding…' : 'Add Task'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
