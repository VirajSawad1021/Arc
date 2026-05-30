'use client';
import { useState } from 'react';
import { Lightbulb, Users, TrendingUp, Clock, Plus, ChevronRight, Zap, Check, X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';

const PROGRAMS = [
  {
    id: 'p1',
    title: 'Intro to Machine Learning Bootcamp',
    desc: 'A 4-week beginner-friendly bootcamp covering supervised learning, feature engineering, and model evaluation. Detected as high-demand from student queries in Campus Orbit.',
    demandScore: 94,
    signalCount: 67,
    suggestedDate: 'March 10–31, 2026',
    tracks: ['Beginner', 'Python', 'ML Fundamentals'],
    status: 'planned',
    agentNote: 'ARC detected 67 student posts asking about ML basics in Campus Orbit this semester.',
  },
  {
    id: 'p2',
    title: 'Research Paper Reading Circle',
    desc: 'Weekly sessions where members read and present recent NLP/CV papers. Format: 30 min paper summary + 30 min Q&A each week.',
    demandScore: 88,
    signalCount: 43,
    suggestedDate: 'Every Friday, from Mar 7',
    tracks: ['Research', 'NLP', 'Computer Vision'],
    status: 'planned',
    agentNote: '43 members followed research topics in Open Orbit — interest in paper discussions is high.',
  },
  {
    id: 'p3',
    title: 'Kaggle Team Challenge Sprint',
    desc: 'A 2-week competitive ML sprint where club members form teams and compete on a Kaggle dataset. Mentored by senior members.',
    demandScore: 82,
    signalCount: 38,
    suggestedDate: 'April 4–18, 2026',
    tracks: ['Intermediate', 'Competition', 'Team'],
    status: 'approved',
    agentNote: 'Member survey and previous hackathon participation data indicate strong interest.',
  },
  {
    id: 'p4',
    title: 'Career Night: Roles in AI & Data',
    desc: 'Panel event with 4 industry speakers from ML engineering, data science, AI research, and AI product roles. Open to all year groups.',
    demandScore: 78,
    signalCount: 55,
    suggestedDate: 'February 28, 2026',
    tracks: ['Careers', 'Networking'],
    status: 'approved',
    agentNote: '55 final-year students expressed interest in AI careers via ARC MATCH profiles.',
  },
  {
    id: 'p5',
    title: 'Ethics in AI Reading Group',
    desc: 'Monthly sessions exploring the ethical dimensions of AI — fairness, interpretability, algorithmic bias, and societal impact.',
    demandScore: 65,
    signalCount: 24,
    suggestedDate: 'Once a month from March',
    tracks: ['Ethics', 'Discussion', 'Policy'],
    status: 'suggested',
    agentNote: 'ARC detected growing interest in AI ethics topics across student assignments and Campus Orbit posts.',
  },
  {
    id: 'p6',
    title: 'Guest Lecture: Large Language Models in Production',
    desc: 'A 90-minute technical talk by a senior engineer from a major AI lab covering how LLMs are deployed, fine-tuned, and monitored in production environments.',
    demandScore: 90,
    signalCount: 71,
    suggestedDate: 'March 5, 2026',
    tracks: ['LLMs', 'Infrastructure', 'Advanced'],
    status: 'approved',
    agentNote: 'LLM topic has the highest engagement rate in all club posts this semester.',
  },
];

const STATUS_CONFIG = {
  suggested: { label: 'Agent Suggestion', color: '#F59E0B', bg: '#FEF3C7' },
  planned:   { label: 'Planned', color: '#0EA5E9', bg: '#E0F2FE' },
  approved:  { label: 'Approved', color: '#22C55E', bg: '#F0FDF4' },
};

const FILTER_OPTIONS = ['All', 'Suggested', 'Planned', 'Approved'];

export default function ClubProgramsPage() {
  const [filter, setFilter] = useState('All');
  const [programs, setPrograms] = useState(PROGRAMS);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const approve = (id: string) => {
    setPrograms(prev => prev.map(p => p.id === id ? { ...p, status: 'approved' } : p));
  };

  const dismiss = (id: string) => {
    setPrograms(prev => prev.filter(p => p.id !== id));
  };

  const filtered = filter === 'All'
    ? programs
    : programs.filter(p => p.status === filter.toLowerCase());

  return (
    <AppLayout role="club">
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Programs</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Agent-detected student demand · Data Science Club · Spring 2026</p>
          </div>
          <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4]">
            <Plus size={12} /> Propose Program
          </button>
        </div>

        {/* Agent signal banner */}
        <div className="flex items-start gap-3 bg-[#5B4EFF]/6 border border-[#5B4EFF]/20 rounded-2xl px-4 py-3 mb-5">
          <Zap size={14} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-[#5B4EFF]">ARC Agent Analysis</p>
            <p className="text-[11px] text-[#6B6860] mt-0.5">
              This list is generated from Campus Orbit post signals, student queries, and ARC MATCH profile trends.
              Programs are ranked by detected student demand score. Approve a program to begin planning.
            </p>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-5">
          {FILTER_OPTIONS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${filter === f ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]'}`}
            >
              {f}
              {f !== 'All' && (
                <span className="ml-1.5 text-[9px] opacity-70">
                  {programs.filter(p => p.status === f.toLowerCase()).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Programs list */}
        <div className="flex flex-col gap-4">
          {filtered.map(prog => {
            const sconf = STATUS_CONFIG[prog.status as keyof typeof STATUS_CONFIG];
            const isExpanded = expandedId === prog.id;
            return (
              <div key={prog.id} className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
                <div
                  className="flex items-start gap-4 p-5 cursor-pointer hover:bg-[#FAFAF8] transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : prog.id)}
                >
                  {/* Demand score */}
                  <div className="flex flex-col items-center gap-1 flex-shrink-0">
                    <div className="w-12 h-12 rounded-xl bg-[#5B4EFF]/10 flex flex-col items-center justify-center">
                      <span className="text-base font-bold text-[#5B4EFF]">{prog.demandScore}</span>
                    </div>
                    <span className="text-[8px] text-[#9B9994] text-center">demand</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-sm font-bold text-[#1A1917]">{prog.title}</p>
                      <span
                        className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: sconf.bg, color: sconf.color }}
                      >
                        {sconf.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B6860] line-clamp-2 mb-2">{prog.desc}</p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1 text-[10px] text-[#9B9994]">
                        <Users size={10} /> {prog.signalCount} student signals
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-[#9B9994]">
                        <Clock size={10} /> {prog.suggestedDate}
                      </span>
                      {prog.tracks.map(t => (
                        <span key={t} className="text-[9px] bg-[#F3F1ED] text-[#6B6860] px-2 py-0.5 rounded-full">{t}</span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    {prog.status !== 'approved' && (
                      <button
                        onClick={e => { e.stopPropagation(); approve(prog.id); }}
                        className="flex items-center gap-1 text-[10px] font-semibold bg-[#22C55E] text-white rounded-lg px-2.5 py-1.5 hover:bg-[#16A34A]"
                      >
                        <Check size={10} /> Plan This
                      </button>
                    )}
                    {prog.status === 'suggested' && (
                      <button
                        onClick={e => { e.stopPropagation(); dismiss(prog.id); }}
                        className="p-1.5 rounded-lg text-[#9B9994] hover:bg-[#F3F1ED] hover:text-[#EF4444] transition-colors"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <ChevronRight
                      size={14}
                      className={`text-[#9B9994] transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                    />
                  </div>
                </div>

                {/* Expanded agent note + demand bar */}
                {isExpanded && (
                  <div className="border-t border-[#F3F1ED] px-5 py-4 bg-[#FAFAF8]">
                    <div className="flex items-start gap-2 mb-3">
                      <Zap size={12} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                      <p className="text-[11px] text-[#5B4EFF]">{prog.agentNote}</p>
                    </div>
                    <div className="mb-3">
                      <div className="flex justify-between mb-1">
                        <span className="text-[10px] text-[#9B9994]">Student demand score</span>
                        <span className="text-[10px] font-bold text-[#5B4EFF]">{prog.demandScore} / 100</span>
                      </div>
                      <div className="h-2 bg-[#F3F1ED] rounded-full">
                        <div
                          className="h-2 rounded-full bg-gradient-to-r from-[#5B4EFF] to-[#A855F7] transition-all"
                          style={{ width: `${prog.demandScore}%` }}
                        />
                      </div>
                    </div>
                    {prog.status === 'approved' && (
                      <div className="flex items-center gap-2 text-[11px] text-[#22C55E] font-semibold">
                        <Check size={11} /> Program approved — ready to schedule
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
