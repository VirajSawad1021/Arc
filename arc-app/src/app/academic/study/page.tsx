'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { BookOpen, Clock, Zap, ChevronRight, Play, CheckCircle, Circle, Plus, X, Check, BookMarked } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import type { PlannerTask } from '@/types';

const SESSION_TYPES = ['review', 'flashcard', 'practice', 'exam'] as const;
type SessionType = typeof SESSION_TYPES[number];

const STUDY_PLAN = [
  {
    subject: 'Organic Chemistry', emoji: '🧪', color: '#6366F1', bg: '#EEF2FF',
    weeklyTarget: 8, completed: 3.5, sessions: [
      { title: 'Reaction Mechanisms — SN1/SN2', duration: 50, type: 'review', done: true },
      { title: 'Stereochemistry Q&A', duration: 25, type: 'flashcard', done: true },
      { title: 'Elimination Reactions Practice', duration: 50, type: 'practice', done: false },
      { title: 'Mock Exam Set A', duration: 90, type: 'exam', done: false },
    ],
  },
  {
    subject: 'Advanced ML', emoji: '🤖', color: '#5B4EFF', bg: '#EEF2FF',
    weeklyTarget: 10, completed: 7, sessions: [
      { title: 'Transformer Architecture deep dive', duration: 60, type: 'review', done: true },
      { title: 'Attention mechanism flashcards', duration: 25, type: 'flashcard', done: true },
      { title: 'PyTorch implementation exercise', duration: 90, type: 'practice', done: true },
      { title: 'Paper: BERT reading + notes', duration: 60, type: 'review', done: false },
    ],
  },
  {
    subject: 'Linear Algebra', emoji: '📐', color: '#0EA5E9', bg: '#E0F2FE',
    weeklyTarget: 6, completed: 2, sessions: [
      { title: 'Eigenvalues & eigenvectors', duration: 50, type: 'review', done: false },
      { title: 'Matrix decomposition problems', duration: 50, type: 'practice', done: false },
      { title: 'Past exam problems (2023)', duration: 90, type: 'exam', done: false },
    ],
  },
];

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  review: { label: 'Review', color: '#5B4EFF', bg: '#EEF2FF' },
  flashcard: { label: 'Flashcards', color: '#F59E0B', bg: '#FEF3C7' },
  practice: { label: 'Practice', color: '#22C55E', bg: '#F0FDF4' },
  exam: { label: 'Mock Exam', color: '#EF4444', bg: '#FEE2E2' },
};

// Emoji + color palette for dynamically generated subjects
const SUBJECT_PALETTE = [
  { emoji: '📚', color: '#5B4EFF', bg: '#EEF2FF' },
  { emoji: '🧪', color: '#6366F1', bg: '#EEF2FF' },
  { emoji: '🤖', color: '#0EA5E9', bg: '#E0F2FE' },
  { emoji: '📐', color: '#F59E0B', bg: '#FEF3C7' },
  { emoji: '🔬', color: '#22C55E', bg: '#F0FDF4' },
  { emoji: '💻', color: '#EF4444', bg: '#FEE2E2' },
  { emoji: '📊', color: '#8B5CF6', bg: '#F5F3FF' },
  { emoji: '🌐', color: '#EC4899', bg: '#FDF2F8' },
];

function normSubject(s: string | null | undefined): string {
  return (s ?? 'General').replace(/^#/, '').replace(/-/g, ' ')
    .split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function inferType(task: PlannerTask): typeof SESSION_TYPES[number] {
  const t = task.title.toLowerCase();
  if (t.includes('flashcard')) return 'flashcard';
  if (t.includes('exam') || t.includes('mock') || t.includes('test')) return 'exam';
  if (t.includes('practice') || t.includes('exercise') || t.includes('problem')) return 'practice';
  return 'review';
}

function buildPlanFromTasks(tasks: PlannerTask[]) {
  const subjectMap = new Map<string, PlannerTask[]>();
  for (const t of tasks) {
    const sub = normSubject(t.subject);
    if (!subjectMap.has(sub)) subjectMap.set(sub, []);
    subjectMap.get(sub)!.push(t);
  }
  return Array.from(subjectMap.entries()).map(([subject, subTasks], i) => {
    const p = SUBJECT_PALETTE[i % SUBJECT_PALETTE.length];
    const completedDuration = subTasks.filter(t => t.completed).reduce((s, t) => s + t.duration, 0);
    const totalDuration = subTasks.reduce((s, t) => s + t.duration, 0);
    return {
      subject,
      emoji: p.emoji,
      color: p.color,
      bg: p.bg,
      weeklyTarget: Math.max(4, Math.round(totalDuration / 60)),
      completed: Math.round((completedDuration / 60) * 10) / 10,
      sessions: subTasks.map(t => ({ title: t.title, duration: t.duration, type: inferType(t), done: t.completed, taskId: t.id })),
    };
  });
}

export default function StudyHubPage() {
  const [planState, setPlanState] = useState<typeof STUDY_PLAN>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<SessionType>('review');
  const [newDuration, setNewDuration] = useState('50');
  const [notionStatus, setNotionStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  async function saveToNotion() {
    setNotionStatus('saving');
    try {
      const title = `Study Plan — ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
      const content = planState
        .map(s =>
          `${s.subject} (${s.weeklyTarget}h/week)\n` +
          s.sessions.map(sess => `  ${sess.done ? '[x]' : '[ ]'} ${sess.title} (${sess.duration} min)`).join('\n')
        )
        .join('\n\n');
      const res = await fetch('/api/integrations/notion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, emoji: '📚' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed');
      setNotionStatus('saved');
      setTimeout(() => setNotionStatus('idle'), 3000);
    } catch {
      setNotionStatus('error');
      setTimeout(() => setNotionStatus('idle'), 3000);
    }
  }

  // Load live tasks from /api/tasks and build study plan grouped by subject
  useEffect(() => {
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => {
        if (!Array.isArray(res?.data)) return;
        const tasks: PlannerTask[] = (res.data as PlannerTask[]).filter(t => !t.isRestBlock && !(t as any).is_rest_block);
        if (tasks.length === 0) return;
        const dynamic = buildPlanFromTasks(tasks);
        if (dynamic.length === 0) return;
        setPlanState(dynamic);
        setExpanded(dynamic[0].subject);
        setNewSubject(dynamic[0].subject);
      })
      .catch(() => {});
  }, []);

  function toggleDone(subjectName: string, sessionIdx: number) {
    const subj = planState.find(s => s.subject === subjectName);
    const taskId = (subj?.sessions[sessionIdx] as any)?.taskId;
    const newDone = !subj?.sessions[sessionIdx]?.done;
    setPlanState(prev => prev.map(s => {
      if (s.subject !== subjectName) return s;
      const sessions = s.sessions.map((sess, i) =>
        i === sessionIdx ? { ...sess, done: !sess.done } : sess
      );
      const doneDuration = sessions.filter(sess => sess.done).reduce((acc, sess) => acc + sess.duration, 0);
      return { ...s, sessions, completed: Math.round((doneDuration / 60) * 10) / 10 };
    }));
    // Persist to DB if we have a real task ID
    if (taskId) {
      fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: newDone }),
      }).catch(() => {});
    }
  }

  async function handleAddSession() {
    if (!newTitle.trim()) return;
    setPlanState(prev => prev.map(s => {
      if (s.subject !== newSubject) return s;
      return { ...s, sessions: [...s.sessions, { title: newTitle.trim(), duration: parseInt(newDuration) || 50, type: newType, done: false }] };
    }));
    // Persist to backend
    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          date: new Date().toISOString().slice(0, 10),
          time: '09:00',
          duration: parseInt(newDuration) || 50,
          subject: newSubject,
          agent: 'study',
          priority: 'important',
        }),
      });
    } catch { /* silent - optimistic update already applied */ }
    setNewTitle(''); setNewType('review'); setNewDuration('50');
    setAddOpen(false);
  }

  const totalHours = planState.reduce((s, p) => s + p.weeklyTarget, 0);
  const completedHours = planState.reduce((s, p) => s + p.completed, 0);
  const totalSessions = planState.reduce((s, p) => s + p.sessions.length, 0);
  const doneSessions = planState.reduce((s, p) => s + p.sessions.filter(sess => sess.done).length, 0);

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8E5DF] bg-white">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-[#1A1917]">Study Hub</h1>
              <p className="text-xs text-[#9B9994] mt-0.5">AI-curated plans · Study Agent updates sessions based on your performance</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={saveToNotion}
                disabled={notionStatus === 'saving'}
                className={`flex items-center gap-1.5 text-xs font-semibold rounded-xl px-3 py-2 border transition-colors ${
                  notionStatus === 'saved'  ? 'bg-[#F0FDF4] text-[#16A34A] border-[#22C55E]/30' :
                  notionStatus === 'error'  ? 'bg-[#FEF2F2] text-[#DC2626] border-[#EF4444]/30' :
                  notionStatus === 'saving' ? 'bg-[#F3F1ED] text-[#9B9994] border-[#D4D0C8]' :
                  'bg-white text-[#6B6860] border-[#E8E5DF] hover:border-[#D4D0C8] hover:text-[#1A1917]'
                }`}
              >
                <BookMarked size={12} />
                {notionStatus === 'saving' ? 'Saving…' : notionStatus === 'saved' ? 'Saved to Notion!' : notionStatus === 'error' ? 'Not configured' : 'Save to Notion'}
              </button>
              <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
                <Dialog.Trigger asChild>
                  <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors">
                    <Plus size={12} /> Add Session
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-in fade-in slide-in-from-bottom-4">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <Dialog.Title className="text-base font-bold text-[#1A1917]">Add Study Session</Dialog.Title>
                        <Dialog.Description className="text-xs text-[#9B9994] mt-0.5">Add a custom session to your plan</Dialog.Description>
                      </div>
                      <Dialog.Close asChild><button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16}/></button></Dialog.Close>
                    </div>
                    <div className="flex flex-col gap-3 mb-5">
                      <div>
                        <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Subject</label>
                        <select value={newSubject} onChange={e => setNewSubject(e.target.value)} className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50">
                          {planState.map(s => <option key={s.subject} value={s.subject}>{s.subject}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Session Title *</label>
                        <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. NMR Spectroscopy review" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"/>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Session Type</label>
                        <div className="flex gap-1.5 flex-wrap">
                          {SESSION_TYPES.map(t => {
                            const cfg = TYPE_CONFIG[t];
                            return (
                              <button key={t} onClick={() => setNewType(t)} style={newType === t ? { color: cfg.color, backgroundColor: cfg.bg, borderColor: cfg.color } : {}} className={`text-[11px] font-medium capitalize px-2.5 py-1 rounded-xl border transition-colors ${ newType === t ? 'border' : 'border-[#E8E5DF] text-[#6B6860]' }`}>{TYPE_CONFIG[t].label}</button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Duration (minutes)</label>
                        <input type="number" value={newDuration} onChange={e => setNewDuration(e.target.value)} min="10" max="180" step="5" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50"/>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Dialog.Close asChild><button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED]">Cancel</button></Dialog.Close>
                      <button onClick={handleAddSession} disabled={!newTitle.trim()} className="flex-1 flex items-center justify-center gap-2 text-xs font-semibold bg-[#5B4EFF] text-white py-2.5 rounded-xl hover:bg-[#4840D4] disabled:opacity-40 transition-colors">
                        <Check size={13}/> Add Session
                      </button>
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
              <div className="flex items-center gap-1.5 text-[11px] text-[#22C55E] bg-[#F0FDF4] border border-[#22C55E]/20 px-3 py-1.5 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                Study Agent active
              </div>
            </div>
          </div>
          {/* Weekly summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
            {[{ label: 'Hours this week', val: `${completedHours.toFixed(1)} / ${totalHours}`, color: '#5B4EFF' }, { label: 'Sessions completed', val: `${doneSessions} / ${totalSessions}`, color: '#22C55E' }, { label: 'Subjects active', val: `${planState.length}`, color: '#F59E0B' }].map(s => (
              <div key={s.label} className="bg-[#FAFAF8] border border-[#E8E5DF] rounded-xl px-3 py-2.5">
                <p className="text-[10px] text-[#9B9994]">{s.label}</p>
                <p className="text-base font-bold mt-0.5" style={{ color: s.color }}>{s.val}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-5 flex flex-col gap-4">
          {planState.map(subject => (
            <div key={subject.subject} className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
              {/* Subject header */}
              <button
                onClick={() => setExpanded(expanded === subject.subject ? null : subject.subject)}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#FAFAF8] transition-colors text-left"
              >
                <span className="text-2xl">{subject.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A1917]">{subject.subject}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="w-32 h-1.5 rounded-full bg-[#F3F1ED]">
                      <div className="h-1.5 rounded-full" style={{ width: `${(subject.completed / subject.weeklyTarget) * 100}%`, backgroundColor: subject.color }} />
                    </div>
                    <span className="text-[10px] text-[#9B9994]">{subject.completed}h / {subject.weeklyTarget}h target</span>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-1 rounded-full" style={{ color: subject.color, backgroundColor: subject.bg }}>
                  {subject.sessions.filter(s => s.done).length}/{subject.sessions.length} done
                </span>
                <ChevronRight size={14} className={`text-[#9B9994] transition-transform ${expanded === subject.subject ? 'rotate-90' : ''}`} />
              </button>

              {expanded === subject.subject && (
                <div className="border-t border-[#F3F1ED] divide-y divide-[#F3F1ED]">
                  {subject.sessions.map((session, i) => {
                    const cfg = TYPE_CONFIG[session.type];
                    return (
                      <div key={i} className={`flex items-center gap-3 px-4 py-3 ${session.done ? 'opacity-60' : ''}`}>
                        <button onClick={() => toggleDone(subject.subject, i)}>
                          {session.done
                            ? <CheckCircle size={15} className="text-[#22C55E] flex-shrink-0" />
                            : <Circle size={15} className="text-[#D4D0C8] flex-shrink-0" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-medium ${session.done ? 'line-through text-[#9B9994]' : 'text-[#1A1917]'}`}>{session.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Clock size={9} className="text-[#D4D0C8]" />
                            <span className="text-[10px] text-[#9B9994]">{session.duration} min</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium" style={{ color: cfg.color, backgroundColor: cfg.bg }}>{cfg.label}</span>
                          </div>
                        </div>
                        {!session.done && (
                          <button className="flex items-center gap-1 text-[10px] font-semibold text-white bg-[#5B4EFF] px-2.5 py-1.5 rounded-lg hover:bg-[#4840D4]">
                            <Play size={9} /> Start
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {/* Agent note */}
          <div className="bg-gradient-to-r from-[#5B4EFF]/6 to-[#A855F7]/6 border border-[#5B4EFF]/20 rounded-2xl p-4 flex gap-3">
            <span className="text-xl flex-shrink-0">📚</span>
            <div>
              <p className="text-xs font-bold text-[#1A1917] mb-1">Study Agent Recommendation</p>
              <p className="text-[12px] text-[#4A4845] leading-relaxed">You're spending 40% less time on Organic Chemistry than last week. Exam is in 18 days. I've added 3 additional sessions this week and flagged it as high-priority in your Eisenhower matrix.</p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
