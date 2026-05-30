'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Zap, AlertTriangle, BookOpen, ExternalLink, Sparkles, TrendingUp, ChevronRight } from 'lucide-react';

const SKILL_CATEGORIES = [
  {
    category: 'Machine Learning', color: '#5B4EFF',
    skills: [
      { name: 'Python', level: 90, trend: 'stable' },
      { name: 'PyTorch / TensorFlow', level: 75, trend: 'up' },
      { name: 'NLP & Transformers', level: 68, trend: 'up' },
      { name: 'Computer Vision', level: 55, trend: 'up' },
      { name: 'MLOps / Deployment', level: 40, trend: 'new' },
    ],
  },
  {
    category: 'Software Engineering', color: '#0EA5E9',
    skills: [
      { name: 'React / Next.js', level: 80, trend: 'up' },
      { name: 'System Design', level: 65, trend: 'stable' },
      { name: 'REST APIs', level: 78, trend: 'stable' },
      { name: 'Databases (SQL + NoSQL)', level: 60, trend: 'up' },
    ],
  },
  {
    category: 'Research & Writing', color: '#A855F7',
    skills: [
      { name: 'Literature Review', level: 72, trend: 'up' },
      { name: 'Academic Writing', level: 65, trend: 'up' },
      { name: 'Experiment Design', level: 58, trend: 'new' },
      { name: 'LaTeX', level: 50, trend: 'stable' },
    ],
  },
];

const TREND_COLOR: Record<string, string> = { up: '#22C55E', stable: '#9B9994', new: '#F59E0B' };
const TREND_LABEL: Record<string, string> = { up: '↑', stable: '−', new: 'New' };

const SKILL_GAPS = [
  {
    skill: 'MLOps / Deployment',
    severity: 'critical',
    reason: 'Required by 87% of ML research internships — currently your lowest ML skill',
    resources: [
      { label: 'Full Stack Deep Learning (free)', url: '#' },
      { label: 'MLflow Docs + 3-day project task on planner', url: '#' },
    ],
  },
  {
    skill: 'Experiment Design',
    severity: 'moderate',
    reason: 'Essential for your research paper goal. Identified gap based on assignment feedback.',
    resources: [
      { label: 'Coursera: Design of Experiments', url: '#' },
      { label: 'Practice with your IIT Bombay internship data', url: '#' },
    ],
  },
  {
    skill: 'LaTeX',
    severity: 'moderate',
    reason: 'Below threshold for publishing academic papers. Current level: 50/100.',
    resources: [
      { label: 'Overleaf LaTeX 30-minute tutorial', url: '#' },
      { label: 'Start writing your paper draft in LaTeX today', url: '#' },
    ],
  },
  {
    skill: 'Distributed Systems',
    severity: 'emerging',
    reason: 'Trending skill in top ML labs — not in your current map. Opportunity Agent flagged 3 roles requiring it.',
    resources: [
      { label: 'MIT 6.824: Distributed Systems (free)', url: '#' },
    ],
  },
];

const SEV_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  critical: { label: 'Critical Gap', color: '#EF4444', bg: '#FEF2F2', icon: AlertTriangle },
  moderate: { label: 'Moderate Gap', color: '#F59E0B', bg: '#FFFBEB', icon: AlertTriangle },
  emerging: { label: 'Emerging Skill', color: '#0EA5E9', bg: '#F0F9FF', icon: TrendingUp },
};

export default function SkillsPage() {
  const [openGap, setOpenGap] = useState<string | null>(null);

  const allSkills = SKILL_CATEGORIES.flatMap(c => c.skills);
  const avgLevel = Math.round(allSkills.reduce((s, sk) => s + sk.level, 0) / allSkills.length);
  const growing = allSkills.filter(s => s.trend === 'up').length;

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-xl font-bold text-[#1A1917]">Skills Map</h1>
        </div>
        <p className="text-xs text-[#9B9994] mb-5">Current levels, growth trajectory, and identified gaps — updated by agents</p>

        {/* Summary pills */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[{ label: 'Avg Level', val: `${avgLevel}%`, color: '#5B4EFF' }, { label: 'Skills Growing', val: growing, color: '#22C55E' }, { label: 'Gaps Identified', val: SKILL_GAPS.length, color: '#F59E0B' }].map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl px-4 py-3 text-center">
              <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
              <p className="text-[10px] text-[#9B9994] mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Skill map grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {SKILL_CATEGORIES.map(cat => (
            <div key={cat.category} className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-bold mb-3" style={{ color: cat.color }}>{cat.category}</p>
              <div className="flex flex-col gap-3">
                {cat.skills.map(skill => (
                  <div key={skill.name}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[11px] font-medium text-[#1A1917]">{skill.name}</p>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold" style={{ color: TREND_COLOR[skill.trend] }}>{TREND_LABEL[skill.trend]}</span>
                        <span className="text-[10px] font-bold text-[#1A1917]">{skill.level}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F3F1ED]">
                      <div className="h-1.5 rounded-full transition-all" style={{ width: `${skill.level}%`, backgroundColor: cat.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Agent insight */}
        <div className="flex items-start gap-3 bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 mb-6">
          <Sparkles size={14} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#4A4845] leading-relaxed">
            <span className="font-semibold text-[#5B4EFF]">Skill Gap Agent</span> has identified {SKILL_GAPS.length} gaps based on your goals and profile. ML skills are growing fastest (+12% avg over 60 days). Critical gaps have been added as project tasks to your Daily Planner.
          </p>
        </div>

        {/* Skill Gap Analysis */}
        <div>
          <h2 className="text-sm font-bold text-[#1A1917] mb-1">Skill Gap Analysis</h2>
          <p className="text-[11px] text-[#9B9994] mb-3">Identified by Skill Gap Agent based on your goals, opportunity matches, and industry benchmarks</p>
          <div className="flex flex-col gap-3">
            {SKILL_GAPS.map(gap => {
              const cfg = SEV_CONFIG[gap.severity];
              const Icon = cfg.icon;
              const isOpen = openGap === gap.skill;
              return (
                <div key={gap.skill} className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
                  <button
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-[#FAFAF8] transition-colors"
                    onClick={() => setOpenGap(isOpen ? null : gap.skill)}
                  >
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: cfg.bg }}>
                      <Icon size={14} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#1A1917]">{gap.skill}</p>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                      </div>
                      <p className="text-[11px] text-[#6B6860] mt-0.5 truncate">{gap.reason}</p>
                    </div>
                    <ChevronRight size={13} className={`text-[#9B9994] flex-shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4">
                      <p className="text-[11px] text-[#4A4845] leading-relaxed mb-2">{gap.reason}</p>
                      <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Recommended Resources</p>
                      <div className="flex flex-col gap-1.5">
                        {gap.resources.map((r, i) => (
                          <a key={i} href={r.url} className="flex items-center gap-2 text-[11px] text-[#5B4EFF] hover:underline">
                            <BookOpen size={10} className="flex-shrink-0" /> {r.label} <ExternalLink size={9} className="flex-shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
