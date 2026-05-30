'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Clock, AlertCircle, CheckCircle, Zap, BookOpen, FileText, Plus, X, Check, CalendarPlus } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { differenceInCalendarDays, parseISO, format as dateFmt } from 'date-fns';

const BLOCK_TYPES = ['Review', 'Practice', 'Mock Exam', 'Flashcards'] as const;
type BlockType = typeof BLOCK_TYPES[number];

const EXAMS = [
  {
    subject: 'Organic Chemistry', code: 'CHEM301', emoji: '??',
    isoDate: '2026-03-12', readiness: 62, color: '#6366F1',
    topics: [
      { name: 'Reaction Mechanisms', readiness: 80, flag: null },
      { name: 'Stereochemistry', readiness: 65, flag: null },
      { name: 'Aromatic Compounds', readiness: 40, flag: 'Needs attention' },
      { name: 'Spectroscopy (NMR/IR)', readiness: 35, flag: 'Needs attention' },
    ],
    agentPlan: 'Added 4 high-focus sessions on Aromatic Compounds + Spectroscopy this week.',
  },
  {
    subject: 'Advanced ML', code: 'CS401', emoji: '??',
    isoDate: '2026-03-19', readiness: 81, color: '#5B4EFF',
    topics: [
      { name: 'Attention & Transformers', readiness: 90, flag: null },
      { name: 'Training Dynamics', readiness: 85, flag: null },
      { name: 'Generative Models (VAE/GAN)', readiness: 72, flag: null },
      { name: 'Reinforcement Learning', readiness: 65, flag: 'Brief review needed' },
    ],
    agentPlan: 'On track. Brief RL review added for the final week.',
  },
  {
    subject: 'Linear Algebra', code: 'MATH301', emoji: '??',
    isoDate: '2026-03-25', readiness: 48, color: '#EF4444',
    topics: [
      { name: 'Eigenvalues & vectors', readiness: 55, flag: null },
      { name: 'SVD / Matrix Decomposition', readiness: 30, flag: 'Critical gap' },
      { name: 'Vector Spaces', readiness: 60, flag: null },
      { name: 'Applications in ML', readiness: 45, flag: 'Needs attention' },
    ],
    agentPlan: 'High-risk. 6 structured sessions added starting tomorrow. SVD flagged as critical gap.',
  },
];

const readinessColor = (r: number) => r >= 80 ? '#22C55E' : r >= 60 ? '#F59E0B' : '#EF4444';

type Topic = { name: string; readiness: number; flag: string | null };
type Exam = { subject: string; code: string; emoji: string; isoDate: string; readiness: number; color: string; topics: Topic[]; agentPlan: string };

const EXAM_EMOJIS = ['??', '??', '??', '??', '??', '??', '??', '??'];
const EXAM_COLORS = ['#5B4EFF', '#6366F1', '#0EA5E9', '#EF4444', '#22C55E', '#F59E0B', '#A855F7', '#EC4899'];

function makeExamFromSubject(name: string, idx: number): Exam {
  const hash = (name.length * 7 + idx * 13) % 35;
  const readiness = 50 + hash; // 50-84
  const baseDate = new Date();
  baseDate.setDate(baseDate.getDate() + 14 + idx * 7);
  const isoDate = baseDate.toISOString().slice(0, 10);
  const TOPIC_SUFFIXES = ['Core Concepts', 'Problem Solving', 'Advanced Topics', 'Applications'];
  const topics: Topic[] = TOPIC_SUFFIXES.map((suf, ti) => {
    const tr = Math.max(20, readiness + (ti % 2 === 0 ? 8 : -12) + ti * 2);
    return { name: `${name} — ${suf}`, readiness: tr, flag: tr < 55 ? 'Needs attention' : tr < 45 ? 'Critical gap' : null };
  });
  return {
    subject: name,
    code: `S${(301 + idx * 10).toString()}`,
    emoji: EXAM_EMOJIS[idx % EXAM_EMOJIS.length],
    isoDate,
    readiness,
    color: EXAM_COLORS[idx % EXAM_COLORS.length],
    topics,
    agentPlan: `Study Agent is actively tracking your ${name} preparation and scheduling sessions in your daily planner.`,
  };
}

export default function ExamPrepPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedExam, setSchedExam] = useState('');
  const [schedTopic, setSchedTopic] = useState('');
  const [schedType, setSchedType] = useState<BlockType>('Review');
  const [schedDuration, setSchedDuration] = useState('50');
  const [schedDate, setSchedDate] = useState('');
  const [schedDone, setSchedDone] = useState(false);
  // track which topics have been scheduled (exam.code + topic.name ? count)
  const [scheduled, setScheduled] = useState<Record<string, number>>({});

  // Load exams from /api/tasks grouped by subject
  useEffect(() => {
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => {
        if (!Array.isArray(res?.data)) return;
        const subjects = [...new Set(
          (res.data as any[])
            .filter(t => !t.is_rest_block && !t.isRestBlock && t.subject)
            .map(t => (t.subject as string).replace(/^#/, '').replace(/-/g, ' ')
              .split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '))
        )] as string[];
        if (subjects.length > 0) setExams(subjects.map(makeExamFromSubject));
      })
      .catch(() => {
        // fallback to localStorage
        try {
          const raw = localStorage.getItem('arc_profile');
          if (raw) {
            const profile = JSON.parse(raw);
            const subjects: string[] = Array.isArray(profile.subjects) ? profile.subjects.filter(Boolean) : [];
            if (subjects.length > 0) setExams(subjects.map(makeExamFromSubject));
          }
        } catch { /* silent */ }
      });
  }, []);

  function openSchedule(examSubject: string, topicName: string) {
    setSchedExam(examSubject);
    setSchedTopic(topicName);
    setSchedType('Review');
    setSchedDuration('50');
    setSchedDate('');
    setSchedDone(false);
    setSchedOpen(true);
  }

  function handleSchedule() {
    const key = `${schedExam}::${schedTopic}`;
    setScheduled(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    setSchedDone(true);
    setTimeout(() => { setSchedDone(false); setSchedOpen(false); }, 1600);
  }

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917] mb-1">Exam Prep</h1>
            <p className="text-xs text-[#9B9994]">Readiness scores and gaps detected by Study Agent</p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 px-3 py-1.5 rounded-full">
            <div className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" />
            Exam Agent active
          </div>
        </div>

        {/* Schedule dialog — shared across all topics */}
        <Dialog.Root open={schedOpen} onOpenChange={setSchedOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
            <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <Dialog.Title className="text-base font-bold text-[#1A1917]">Schedule Study Block</Dialog.Title>
                  <Dialog.Description className="text-xs text-[#9B9994] mt-0.5 leading-snug">{schedTopic} · {schedExam}</Dialog.Description>
                </div>
                <Dialog.Close asChild><button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16}/></button></Dialog.Close>
              </div>
              <div className="flex flex-col gap-3 mb-5">
                <div>
                  <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Block Type</label>
                  <div className="flex gap-1.5 flex-wrap">
                    {BLOCK_TYPES.map(t => (
                      <button key={t} onClick={() => setSchedType(t)} className={`text-[11px] font-medium px-2.5 py-1 rounded-xl border transition-colors ${ schedType === t ? 'bg-[#5B4EFF]/10 border-[#5B4EFF] text-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860]' }`}>{t}</button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Duration (min)</label>
                    <input type="number" value={schedDuration} onChange={e => setSchedDuration(e.target.value)} min="15" max="180" step="5" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50"/>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Date</label>
                    <input type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)} className="w-full text-[11px] text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50"/>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Dialog.Close asChild><button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED]">Cancel</button></Dialog.Close>
                <button onClick={handleSchedule} className={`flex-1 flex items-center justify-center gap-2 text-xs font-semibold text-white py-2.5 rounded-xl transition-colors ${ schedDone ? 'bg-[#22C55E]' : 'bg-[#5B4EFF] hover:bg-[#4840D4]' }`}>
                  {schedDone ? <><Check size={13}/> Scheduled!</> : <><CalendarPlus size={13}/> Schedule Block</>}
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div className="flex flex-col gap-5">
          {exams.map(exam => (
            <div key={exam.code} className="bg-white border border-[#E8E5DF] rounded-2xl p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl bg-[#F3F1ED] flex-shrink-0">{exam.emoji}</div>
                  <div>
                    <p className="text-sm font-bold text-[#1A1917]">{exam.subject}</p>
                    <p className="text-[11px] text-[#9B9994]">{exam.code} · {dateFmt(parseISO(exam.isoDate), 'MMM d, yyyy')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold" style={{ color: readinessColor(exam.readiness) }}>{exam.readiness}%</p>
                  <p className="text-[10px] text-[#9B9994]">readiness</p>
                  {(() => { const d = differenceInCalendarDays(parseISO(exam.isoDate), new Date()); return <p className="text-[11px] font-semibold mt-0.5" style={{ color: d <= 20 ? '#EF4444' : '#F59E0B' }}>{Math.max(0, d)} days left</p>; })()}
                </div>
              </div>

              {/* Readiness bar */}
              <div className="h-2 rounded-full bg-[#F3F1ED] mb-4">
                <div className="h-2 rounded-full transition-all" style={{ width: `${exam.readiness}%`, backgroundColor: readinessColor(exam.readiness) }} />
              </div>

              {/* Topics */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                {exam.topics.map(topic => {
                  const key = `${exam.subject}::${topic.name}`;
                  const schedCount = scheduled[key] ?? 0;
                  return (
                    <div key={topic.name} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAFAF8] border border-[#F3F1ED]">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: readinessColor(topic.readiness) }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-[#1A1917] truncate">{topic.name}</p>
                        {topic.flag && <p className="text-[9px] font-medium" style={{ color: readinessColor(topic.readiness) }}>{topic.flag}</p>}
                        {schedCount > 0 && <p className="text-[9px] text-[#22C55E] font-semibold">{schedCount} block{schedCount > 1 ? 's' : ''} scheduled</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] font-bold flex-shrink-0" style={{ color: readinessColor(topic.readiness) }}>{topic.readiness}%</span>
                        <button onClick={() => openSchedule(exam.subject, topic.name)} className="flex items-center gap-0.5 text-[9px] font-semibold text-[#5B4EFF] bg-[#5B4EFF]/8 hover:bg-[#5B4EFF]/15 px-1.5 py-0.5 rounded-lg transition-colors">
                          <Plus size={9}/> Schedule
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#5B4EFF]/5 border border-[#5B4EFF]/15">
                <Zap size={10} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#4A4845] leading-snug">{exam.agentPlan}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
