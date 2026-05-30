'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import Dialog from '@/components/ui/Dialog';
import { Plus, Sparkles, Download, Filter } from 'lucide-react';

type AchievementType = 'publication' | 'award' | 'leadership' | 'internship' | 'academic';
type Achievement = { id: string; year: string; month: string; title: string; org: string; desc: string; type: AchievementType; emoji: string };

const TYPE_COLOR: Record<string, string> = {
  publication: '#5B4EFF', award: '#F59E0B', leadership: '#0EA5E9', internship: '#22C55E', academic: '#A855F7',
};
const TYPE_LABEL: Record<string, string> = {
  publication: 'Publication', award: 'Award', leadership: 'Leadership', internship: 'Internship', academic: 'Academic',
};

const SEED: Achievement[] = [
  { id: 'a1', year: '2026', month: 'Jan', title: 'Research Paper Accepted', org: 'IEEE ICAI 2026', desc: 'Co-authored paper on adaptive learning systems accepted to IEEE.', type: 'publication', emoji: '??' },
  { id: 'a2', year: '2025', month: 'Nov', title: 'Hackathon 1st Place', org: 'HackBITS 2025', desc: 'Built a student mental-health AI app — won ?50,000 prize.', type: 'award', emoji: '??' },
  { id: 'a3', year: '2025', month: 'Sep', title: 'Google Developer Student Club Lead', org: 'GDSC BITS Pilani', desc: 'Elected lead for 2025–26. Organized 12+ events with 600+ attendees.', type: 'leadership', emoji: '??' },
  { id: 'a4', year: '2025', month: 'Aug', title: 'Summer Research Intern', org: 'IIT Bombay NLP Lab', desc: '8-week research internship. Worked on large-scale corpus preprocessing pipelines.', type: 'internship', emoji: '??' },
  { id: 'a5', year: '2025', month: 'Apr', title: "Dean's List — Spring 2025", org: 'BITS Pilani', desc: 'Top 5% of class. GPA: 9.4/10.', type: 'academic', emoji: '??' },
  { id: 'a6', year: '2024', month: 'Dec', title: 'Smart India Hackathon Finalist', org: 'Govt. of India', desc: 'National finalist — AI for public healthcare track.', type: 'award', emoji: '??' },
];

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const EMOJI_BY_TYPE: Record<AchievementType, string> = { publication: '??', award: '??', leadership: '??', internship: '??', academic: '??' };

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<Achievement[]>(SEED);
  const [filter, setFilter] = useState<string>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [exported, setExported] = useState(false);

  // Load achievements from arc_profile.achievements on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('arc_profile');
      if (raw) {
        const profile = JSON.parse(raw);
        const profileAch: string[] = Array.isArray(profile.achievements) ? profile.achievements.filter(Boolean) : [];
        if (profileAch.length > 0) {
          const currentMonth = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][new Date().getMonth()];
          const currentYear = new Date().getFullYear().toString();
          const fromProfile: Achievement[] = profileAch.map((text, i) => ({
            id: `pach-${i}`,
            year: currentYear,
            month: currentMonth,
            title: text,
            org: 'Personal',
            desc: text,
            type: 'academic' as AchievementType,
            emoji: '??',
          }));
          // Prepend profile achievements; avoid duplicating seeds with same title
          const seedFiltered = SEED.filter(s => !fromProfile.some(p => p.title === s.title));
          setAchievements([...fromProfile, ...seedFiltered]);
        }
      }
    } catch { /* silent */ }
  }, []);

  // form state
  const [newTitle, setNewTitle] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<AchievementType>('award');
  const [newMonth, setNewMonth] = useState('Jan');
  const [newYear, setNewYear] = useState('2026');

  const filtered = filter === 'all' ? achievements : achievements.filter(a => a.type === filter);

  function handleAdd() {
    if (!newTitle.trim()) return;
    const entry: Achievement = {
      id: `a-${Date.now()}`, year: newYear, month: newMonth,
      title: newTitle.trim(), org: newOrg.trim() || 'Self', desc: newDesc.trim(),
      type: newType, emoji: EMOJI_BY_TYPE[newType],
    };
    const updated = [entry, ...achievements];
    setAchievements(updated);
    // Persist all non-seed titles back to arc_profile.achievements
    try {
      const raw = localStorage.getItem('arc_profile');
      const profile = raw ? JSON.parse(raw) : {};
      const allTitles = updated
        .filter(a => !SEED.some(s => s.id === a.id))
        .map(a => a.title);
      localStorage.setItem('arc_profile', JSON.stringify({ ...profile, achievements: allTitles }));
    } catch { /* silent */ }
    setNewTitle(''); setNewOrg(''); setNewDesc(''); setNewType('award'); setNewMonth('Jan');
    setAddOpen(false);
  }

  function handleExport() {
    setExported(true);
    setTimeout(() => setExported(false), 2500);
  }

  const stats = [
    { label: 'Total', val: achievements.length, emoji: '??' },
    { label: 'Awards', val: achievements.filter(a => a.type === 'award').length, emoji: '??' },
    { label: 'Publications', val: achievements.filter(a => a.type === 'publication').length, emoji: '??' },
    { label: 'Leadership', val: achievements.filter(a => a.type === 'leadership').length, emoji: '??' },
  ];

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Achievements</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Your milestone timeline — tracked and enriched by ARC agents</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition-all ${
                exported ? 'border-[#22C55E] text-[#22C55E] bg-[#F0FDF4]' : 'border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]'
              }`}
            >
              <Download size={12} /> {exported ? 'Copied to CV!' : 'Export to CV'}
            </button>
            <button
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors"
            >
              <Plus size={12} /> Log Achievement
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {stats.map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl px-4 py-3 flex items-center gap-3">
              <span className="text-2xl">{s.emoji}</span>
              <div>
                <p className="text-xl font-bold text-[#1A1917]">{s.val}</p>
                <p className="text-[10px] text-[#9B9994]">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Agent banner */}
        <div className="flex items-start gap-3 bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 mb-5">
          <Sparkles size={14} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#4A4845] leading-relaxed">
            <span className="font-semibold text-[#5B4EFF]">Achievement Agent</span> is building your live CV from this timeline. New achievements are auto-detected from your planner completions, Pomodoro sessions, and campus orbit activity.
          </p>
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1.5 flex-wrap mb-5">
          <Filter size={12} className="text-[#9B9994]" />
          {['all', 'award', 'publication', 'leadership', 'internship', 'academic'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                filter === f ? 'border-[#5B4EFF] text-[#5B4EFF] bg-[#EEF2FF] font-semibold' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40'
              }`}
            >
              {f === 'all' ? 'All' : TYPE_LABEL[f]}
            </button>
          ))}
        </div>

        {/* Timeline */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-[#9B9994] text-sm">No achievements in this category yet.</div>
        ) : (
          <div className="relative">
            <div className="absolute left-5 top-0 bottom-0 w-px bg-[#E8E5DF]" />
            <div className="flex flex-col gap-6">
              {filtered.map(item => (
                <div key={item.id} className="flex gap-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl bg-white border-2 flex-shrink-0 z-10" style={{ borderColor: TYPE_COLOR[item.type] }}>
                    {item.emoji}
                  </div>
                  <div className="flex-1 bg-white border border-[#E8E5DF] rounded-2xl p-4 hover:shadow-sm transition-shadow">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#1A1917]">{item.title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-[11px] font-medium" style={{ color: TYPE_COLOR[item.type] }}>{item.org}</p>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: TYPE_COLOR[item.type] + '18', color: TYPE_COLOR[item.type] }}>{TYPE_LABEL[item.type]}</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-[#9B9994] flex-shrink-0">{item.month} {item.year}</span>
                    </div>
                    {item.desc && <p className="text-[12px] text-[#4A4845] mt-1.5 leading-relaxed">{item.desc}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Log Achievement Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen} title="Log Achievement">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Type</p>
              <select value={newType} onChange={e => setNewType(e.target.value as AchievementType)} className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2 outline-none focus:border-[#5B4EFF]/50">
                <option value="award">Award / Prize</option>
                <option value="publication">Publication</option>
                <option value="leadership">Leadership</option>
                <option value="internship">Internship / Role</option>
                <option value="academic">Academic</option>
              </select>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Date</p>
              <div className="flex gap-1.5">
                <select value={newMonth} onChange={e => setNewMonth(e.target.value)} className="flex-1 text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-2 py-2 outline-none focus:border-[#5B4EFF]/50">
                  {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <select value={newYear} onChange={e => setNewYear(e.target.value)} className="w-20 text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-2 py-2 outline-none focus:border-[#5B4EFF]/50">
                  {['2024','2025','2026'].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Title</p>
            <input autoFocus value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. 1st Place at National Hackathon" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Organisation / Institution</p>
            <input value={newOrg} onChange={e => setNewOrg(e.target.value)} placeholder="e.g. Google, IIT Bombay, SIH" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Description <span className="font-normal text-[#9B9994]">(optional)</span></p>
            <textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} rows={2} placeholder="Brief description of the achievement..." className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none" />
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button onClick={() => setAddOpen(false)} className="text-sm px-4 py-2 rounded-xl border border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]">Cancel</button>
            <button onClick={handleAdd} disabled={!newTitle.trim()} className="text-sm font-semibold px-4 py-2 rounded-xl bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors">Log Achievement</button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  );
}
