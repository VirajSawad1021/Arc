'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import Dialog from '@/components/ui/Dialog';
import { CheckCircle, Circle, ChevronRight, Plus, Zap, Trash2, Sparkles, X } from 'lucide-react';

type Milestone = { text: string; done: boolean };
type Goal = { id: string; title: string; emoji: string; deadline: string; progress: number; milestones: Milestone[]; agentNote: string };

const EMOJI_OPTIONS = ['??', '??', '??', '??', '??', '??', '??', '??', '???', '??', '??', '??'];

function calcProgress(ms: Milestone[]) { return ms.length ? Math.round(ms.filter(m => m.done).length / ms.length * 100) : 0; }

const GOALS: Goal[] = [
  {
    id: 'g1', title: 'Land a Research Internship at a top-10 lab', emoji: '??', deadline: 'May 2026', progress: 72,
    milestones: [
      { text: 'Identify 20 target labs', done: true },
      { text: 'Cold email 15 professors', done: true },
      { text: 'Prepare research portfolio', done: true },
      { text: 'Complete take-home projects', done: false },
      { text: 'Receive and accept offer', done: false },
    ],
    agentNote: 'IIT Bombay NLP Lab and DeepMind have viewed your profile this week — high probability of an offer if you follow up.',
  },
  {
    id: 'g2', title: 'Publish first research paper', emoji: '??', deadline: 'Apr 2026', progress: 55,
    milestones: [
      { text: 'Choose research topic', done: true },
      { text: 'Literature review complete', done: true },
      { text: 'Run experiments', done: false },
      { text: 'Draft paper', done: false },
      { text: 'Submit to venue', done: false },
    ],
    agentNote: 'You\'re on track for IEEE ICAI 2026 deadline. Experiments estimated to complete in ~2 weeks based on current pace.',
  },
  {
    id: 'g3', title: 'Launch a sustainability tech startup', emoji: '??', deadline: 'Dec 2026', progress: 20,
    milestones: [
      { text: 'Define problem + target market', done: true },
      { text: 'Build MVP prototype', done: false },
      { text: 'User testing with 50 users', done: false },
      { text: 'Apply to incubator/accelerator', done: false },
      { text: 'Secure seed funding', done: false },
    ],
    agentNote: 'Three climate-tech accelerators accepting applications now — Opportunity Agent has flagged them with 85%+ match scores.',
  },
];

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>(GOALS);
  const [expanded, setExpanded] = useState<string | null>('g1');
  const [addOpen, setAddOpen] = useState(false);
  const [newEmoji, setNewEmoji] = useState('??');
  const [newTitle, setNewTitle] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newMilestones, setNewMilestones] = useState(['']);

  // Load goals from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('arc_goals');
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved) && saved.length > 0) {
          setGoals(saved);
          setExpanded(saved[0]?.id ?? null);
        }
      }
    } catch { /* silent */ }
  }, []);

  // Persist goals to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('arc_goals', JSON.stringify(goals));
    } catch { /* silent */ }
  }, [goals]);

  function deleteGoal(goalId: string) {
    setGoals(gs => gs.filter(g => g.id !== goalId));
    if (expanded === goalId) setExpanded(null);
  }

  function toggleMilestone(goalId: string, idx: number) {
    setGoals(gs => gs.map(g => {
      if (g.id !== goalId) return g;
      const milestones = g.milestones.map((m, i) => i === idx ? { ...m, done: !m.done } : m);
      return { ...g, milestones, progress: calcProgress(milestones) };
    }));
  }

  function handleAddGoal() {
    if (!newTitle.trim()) return;
    const milestones = newMilestones.filter(m => m.trim()).map(t => ({ text: t.trim(), done: false }));
    const goal: Goal = {
      id: `g-${Date.now()}`, title: newTitle.trim(), emoji: newEmoji,
      deadline: newDeadline ? new Date(newDeadline + '-01').toLocaleString('en-US', { month: 'short', year: 'numeric' }) : 'No deadline',
      progress: 0,
      milestones: milestones.length ? milestones : [{ text: 'First step', done: false }],
      agentNote: 'Goal Agent is tracking this — milestones will be broken down into planner tasks automatically.',
    };
    setGoals(gs => [...gs, goal]);
    setExpanded(goal.id);
    setNewTitle(''); setNewDeadline(''); setNewEmoji('??'); setNewMilestones(['']);
    setAddOpen(false);
  }

  const overallProgress = goals.length ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length) : 0;
  const milestoneDone = goals.reduce((s, g) => s + g.milestones.filter(m => m.done).length, 0);

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Goals</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Long-term goals tracked and nudged by your agents</p>
          </div>
          <button onClick={() => setAddOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors">
            <Plus size={12} /> Add Goal
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[{ label: 'Active Goals', val: goals.length, color: '#1A1917' }, { label: 'Overall Progress', val: `${overallProgress}%`, color: '#5B4EFF' }, { label: 'Milestones Done', val: milestoneDone, color: '#22C55E' }].map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl px-4 py-3 text-center">
              <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
              <p className="text-[10px] text-[#9B9994] mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Agent banner */}
        <div className="flex items-start gap-3 bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 mb-5">
          <Sparkles size={14} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#4A4845] leading-relaxed">
            <span className="font-semibold text-[#5B4EFF]">Goal Agent</span> monitors your milestone pace. Overdue milestones are automatically escalated to your Eisenhower Matrix and Daily Planner.
          </p>
        </div>

        {/* Goal cards */}
        <div className="flex flex-col gap-4">
          {goals.map(goal => (
            <div key={goal.id} className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
              <div className="flex items-center gap-3 p-4 cursor-pointer hover:bg-[#FAFAF8] transition-colors" onClick={() => setExpanded(expanded === goal.id ? null : goal.id)}>
                <span className="text-2xl">{goal.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A1917]">{goal.title}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="flex-1 h-1.5 rounded-full bg-[#F3F1ED]">
                      <div className="h-1.5 rounded-full bg-gradient-to-r from-[#5B4EFF] to-[#A855F7] transition-all" style={{ width: `${goal.progress}%` }} />
                    </div>
                    <span className="text-[10px] font-semibold text-[#5B4EFF] flex-shrink-0">{goal.progress}%</span>
                    <span className="text-[10px] text-[#9B9994] flex-shrink-0">by {goal.deadline}</span>
                  </div>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); deleteGoal(goal.id); }}
                  className="text-[#D4D0C8] hover:text-[#EF4444] transition-colors flex-shrink-0 p-1"
                  title="Delete goal"
                >
                  <X size={13} />
                </button>
                <ChevronRight size={14} className={`text-[#9B9994] transition-transform flex-shrink-0 ${expanded === goal.id ? 'rotate-90' : ''}`} />
              </div>
              {expanded === goal.id && (
                <div className="px-4 pb-4">
                  <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Milestones — click to toggle</p>
                  <div className="flex flex-col gap-2 mb-3">
                    {goal.milestones.map((m, i) => (
                      <button key={i} onClick={() => toggleMilestone(goal.id, i)} className="flex items-center gap-2.5 w-full text-left group">
                        {m.done ? <CheckCircle size={14} className="text-[#22C55E] flex-shrink-0" /> : <Circle size={14} className="text-[#D4D0C8] group-hover:text-[#5B4EFF] flex-shrink-0 transition-colors" />}
                        <span className={`text-[12px] transition-colors ${m.done ? 'line-through text-[#9B9994]' : 'text-[#1A1917] group-hover:text-[#5B4EFF]'}`}>{m.text}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-[#5B4EFF]/5 border border-[#5B4EFF]/15">
                    <Zap size={11} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-[#4A4845] leading-relaxed">{goal.agentNote}</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add Goal Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen} title="Add New Goal">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-2">Choose Icon</p>
            <div className="flex flex-wrap gap-2">
              {EMOJI_OPTIONS.map(e => (
                <button key={e} onClick={() => setNewEmoji(e)} className={`w-9 h-9 rounded-xl text-base flex items-center justify-center transition-all ${newEmoji === e ? 'bg-[#5B4EFF]/10 ring-2 ring-[#5B4EFF]' : 'bg-[#F3F1ED] hover:bg-[#E8E5DF]'}`}>{e}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Goal Title</p>
            <input autoFocus value={newTitle} onChange={e => setNewTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddGoal()} placeholder="e.g. Land a research internship at a top lab" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Target Deadline</p>
            <input type="month" value={newDeadline} onChange={e => setNewDeadline(e.target.value)} className="text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-semibold text-[#4A4845]">Milestones</p>
              <button onClick={() => setNewMilestones(ms => [...ms, ''])} className="text-[10px] text-[#5B4EFF] font-semibold hover:underline">+ Add</button>
            </div>
            <div className="flex flex-col gap-1.5">
              {newMilestones.map((ms, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Circle size={11} className="text-[#D4D0C8] flex-shrink-0" />
                  <input value={ms} onChange={e => setNewMilestones(prev => prev.map((v, j) => j === i ? e.target.value : v))} placeholder={`Milestone ${i + 1}`} className="flex-1 text-xs text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-lg px-2.5 py-1.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]" />
                  {newMilestones.length > 1 && <button onClick={() => setNewMilestones(prev => prev.filter((_, j) => j !== i))} className="text-[#D4D0C8] hover:text-[#EF4444] transition-colors"><Trash2 size={11} /></button>}
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button onClick={() => setAddOpen(false)} className="text-sm px-4 py-2 rounded-xl border border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]">Cancel</button>
            <button onClick={handleAddGoal} disabled={!newTitle.trim()} className="text-sm font-semibold px-4 py-2 rounded-xl bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors">Add Goal</button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  );
}
