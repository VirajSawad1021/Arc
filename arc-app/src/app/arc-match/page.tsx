'use client';
import { useState, useEffect } from 'react';
import { Zap, Target, BookOpen, Code2, Globe, Users, Heart, X, ChevronRight, Sparkles, Clock, Send, Search, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { OPPORTUNITIES } from '@/lib/data';
import { SkeletonCard } from '@/components/ui/Skeleton';

const PROFILE_SKILLS = ['Machine Learning', 'Python', 'System Design', 'Data Analysis', 'React', 'Leadership'];
const PROFILE_GOALS = ['Land a research internship', 'Start a sustainability tech venture', 'Publish a paper by semester end'];
const FINGERPRINT_TAGS = ['Analytical Thinker', 'Morning Learner', 'Solo-focused', 'High Pressure Tolerance', 'Visual Learner'];

const MATCH_TIMELINE = [
  { time: '2h ago', event: 'Google Research Fellowship detected — 95% match', color: '#5B4EFF' },
  { time: '1d ago', event: 'Profile broadcasted to 3 new labs via Open Orbit', color: '#22C55E' },
  { time: '2d ago', event: 'Microsoft AI residency deadline reminder sent', color: '#F59E0B' },
  { time: '5d ago', event: 'Stanford ML Lab collaboration opportunity saved', color: '#0EA5E9' },
];

const TYPE_ICONS: Record<string, string> = {
  internship: '💼',
  research: '🔬',
  fellowship: '🏆',
  hackathon: '⚡',
  scholarship: '🎓',
  collaboration: '🤝',
};

const COMPLETENESS_FIELDS = [
  { key: 'name', label: 'Name', weight: 10 },
  { key: 'year', label: 'Year', weight: 10 },
  { key: 'branch', label: 'Branch', weight: 10 },
  { key: 'skills', label: 'Skills', weight: 20, isArray: true },
  { key: 'goals', label: 'Goals', weight: 20, isArray: true },
  { key: 'learningStyle', label: 'Learning Style', weight: 10 },
  { key: 'role', label: 'Role', weight: 10 },
  { key: 'focusDuration', label: 'Focus Duration', weight: 10 },
];

export default function ArcMatchPage() {
  const [savedCards, setSavedCards] = useState<Set<string>>(new Set());
  const [dismissedCards, setDismissedCards] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<typeof OPPORTUNITIES | null>(null);
  const [searching, setSearching] = useState(false);
  const [profileData, setProfileData] = useState<Record<string, any> | null>(null);
  const [profileCompleteness, setProfileCompleteness] = useState(78);
  const [lastBroadcast, setLastBroadcast] = useState('2h ago');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('arc_profile');
      if (raw) {
        const p = JSON.parse(raw);
        setProfileData(p);
        let score = 0;
        for (const f of COMPLETENESS_FIELDS) {
          const val = p[f.key];
          if ((f as any).isArray ? Array.isArray(val) && val.length > 0 : val && String(val).trim()) {
            score += f.weight;
          }
        }
        setProfileCompleteness(Math.min(100, score));
      }
    } catch {}
    const stored = localStorage.getItem('arc_last_broadcast');
    if (!stored) {
      localStorage.setItem('arc_last_broadcast', Date.now().toString());
    } else {
      const diff = Date.now() - parseInt(stored, 10);
      const mins = Math.floor(diff / 60000);
      setLastBroadcast(mins < 60 ? `${mins}m ago` : `${Math.floor(mins / 60)}h ago`);
    }
    setLoading(false);
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) { setSearchResults(null); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/opportunities?q=${encodeURIComponent(searchQuery.trim())}&limit=20`);
      const json = await res.json();
      if (json.success) setSearchResults(json.data);
    } catch {}
    setSearching(false);
  };

  const clearSearch = () => { setSearchQuery(''); setSearchResults(null); };

  const baseOpps = searchResults ?? OPPORTUNITIES;
  const visibleOpps = baseOpps.filter((o: any) => !dismissedCards.has(o.id));

  return (
    <AppLayout>
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E5DF] bg-white flex-shrink-0">
          <div>
            <h1 className="text-lg font-bold text-[#1A1917] flex items-center gap-2">
              ARC MATCH
              <span className="text-xs font-medium bg-[#5B4EFF]/10 text-[#5B4EFF] px-2 py-0.5 rounded-full">{visibleOpps.length} matches</span>
            </h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Your profile is live — agents are broadcasting to matching opportunities</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-[#22C55E] bg-[#F0FDF4] border border-[#22C55E]/20 px-3 py-1.5 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
              Profile is broadcasting
            </div>
          </div>
        </div>

        {/* Main split */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Live profile */}
          <div className="w-80 flex-shrink-0 border-r border-[#E8E5DF] bg-[#F3F1ED] overflow-y-auto px-5 py-5 flex flex-col gap-5">
            {/* Avatar + name */}
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-2xl shadow-md">🧑‍💻</div>
              <p className="font-bold text-sm text-[#1A1917] mt-2">Viraj Sharma</p>
              <p className="text-[11px] text-[#9B9994]">Computer Science · 2nd Year · BITS Pilani</p>
              <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-[#9B9994]">
                <Clock size={10} /> Last broadcast: {lastBroadcast}
              </div>
            </div>

            {/* Profile Completeness */}
            <div className="bg-white rounded-xl p-3 border border-[#E8E5DF]">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-semibold text-[#1A1917]">Profile Completeness</p>
                <span className={`text-[10px] font-bold ${profileCompleteness >= 80 ? 'text-[#22C55E]' : profileCompleteness >= 50 ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>{profileCompleteness}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F3F1ED] overflow-hidden mb-2.5">
                <div
                  className="h-2 rounded-full transition-all duration-700"
                  style={{ width: `${profileCompleteness}%`, background: profileCompleteness >= 80 ? 'linear-gradient(90deg,#22C55E,#16A34A)' : profileCompleteness >= 50 ? 'linear-gradient(90deg,#F59E0B,#D97706)' : 'linear-gradient(90deg,#EF4444,#DC2626)' }}
                />
              </div>
              <div className="flex flex-col gap-1">
                {COMPLETENESS_FIELDS.slice(0, 5).map(f => {
                  const val = profileData?.[f.key];
                  const filled = (f as any).isArray ? Array.isArray(val) && val.length > 0 : val && String(val).trim();
                  return (
                    <div key={f.key} className="flex items-center gap-1.5">
                      {filled
                        ? <CheckCircle2 size={10} className="text-[#22C55E] flex-shrink-0" />
                        : <AlertCircle size={10} className="text-[#F59E0B] flex-shrink-0" />}
                      <span className={`text-[10px] ${filled ? 'text-[#4A4845]' : 'text-[#9B9994]'}`}>{f.label}{!filled && ' — missing'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Skills */}
            <div>
              <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {PROFILE_SKILLS.map(s => (
                  <span key={s} className="text-[10px] px-2 py-1 rounded-lg bg-white border border-[#E8E5DF] text-[#4A4845] font-medium">{s}</span>
                ))}
              </div>
            </div>

            {/* Cognitive fingerprint tags */}
            <div>
              <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Cognitive Profile</p>
              <div className="flex flex-wrap gap-1.5">
                {FINGERPRINT_TAGS.map(t => (
                  <span key={t} className="text-[10px] px-2 py-1 rounded-lg bg-[#5B4EFF]/10 text-[#5B4EFF] font-medium">{t}</span>
                ))}
              </div>
            </div>

            {/* Goals */}
            <div>
              <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Goals</p>
              <ul className="flex flex-col gap-1.5">
                {PROFILE_GOALS.map(g => (
                  <li key={g} className="flex items-start gap-1.5 text-[11px] text-[#4A4845]">
                    <Target size={10} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" /> {g}
                  </li>
                ))}
              </ul>
            </div>

            {/* Match score breakdown */}
            <div className="bg-white rounded-xl p-3 border border-[#E8E5DF]">
              <p className="text-[10px] font-semibold text-[#1A1917] mb-2.5">Profile Strength</p>
              {[
                { label: 'Technical Skills', val: 88 },
                { label: 'Achievements', val: 72 },
                { label: 'Research Fit', val: 91 },
                { label: 'Communication', val: 65 },
              ].map(row => (
                <div key={row.label} className="mb-2">
                  <div className="flex justify-between mb-0.5">
                    <span className="text-[10px] text-[#6B6860]">{row.label}</span>
                    <span className="text-[10px] font-semibold text-[#1A1917]">{row.val}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-[#F3F1ED]">
                    <div className="h-1 rounded-full bg-gradient-to-r from-[#5B4EFF] to-[#A855F7]" style={{ width: `${row.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Match cards + timeline */}
          <div className="flex-1 overflow-y-auto px-5 py-5">
            {/* Semantic search bar */}
            <form onSubmit={handleSearch} className="flex items-center gap-2 mb-5">
              <div className="flex-1 flex items-center gap-2 bg-white border border-[#E8E5DF] rounded-xl px-3.5 py-2.5 focus-within:border-[#5B4EFF]/50 focus-within:ring-1 focus-within:ring-[#5B4EFF]/20 transition-all">
                <Search size={14} className="text-[#9B9994] flex-shrink-0" />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder='Search semantically — e.g. "ML research internship India 2026"'
                  className="flex-1 text-xs text-[#1A1917] bg-transparent outline-none placeholder-[#D4D0C8]"
                />
                {searchResults && (
                  <button type="button" onClick={clearSearch} className="text-[#9B9994] hover:text-[#EF4444] transition-colors">
                    <X size={13} />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="flex items-center gap-1.5 bg-[#5B4EFF] text-white text-xs font-semibold px-3.5 py-2.5 rounded-xl hover:bg-[#4A3DE8] disabled:opacity-50 transition-colors"
              >
                {searching ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {searching ? 'Searching…' : 'AI Search'}
              </button>
            </form>

            {searchResults && (
              <p className="text-[11px] text-[#9B9994] mb-3">
                {searchResults.length === 0
                  ? 'No semantic matches found. Try different keywords.'
                  : `${searchResults.length} semantic match${searchResults.length !== 1 ? 'es' : ''} for "${searchQuery}"`}
              </p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {loading ? (
                [1,2,3,4].map(i => <SkeletonCard key={i} rows={3} className="h-36" />)
              ) : visibleOpps.map(opp => (
                <div key={opp.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 hover:shadow-md transition-shadow relative">
                  {/* Match score badge */}
                  <div className="absolute -top-2.5 -right-2.5 w-12 h-12 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex flex-col items-center justify-center shadow-md">
                    <span className="text-white font-bold text-[11px] leading-none">{opp.matchScore}%</span>
                    <span className="text-white/70 text-[8px]">match</span>
                  </div>

                  <div className="flex items-start gap-3 pr-8">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl bg-[#F3F1ED] flex-shrink-0">
                      {TYPE_ICONS[opp.type] || '📋'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#1A1917] leading-tight">{opp.name}</p>
                      <p className="text-[11px] text-[#9B9994] mt-0.5">{opp.provider}</p>
                    </div>
                  </div>

                  <p className="text-[12px] text-[#4A4845] leading-relaxed mt-3">{opp.description}</p>

                  {/* Match reason */}
                  <p className="mt-3 text-[11px] text-[#6B6860] leading-relaxed italic">{opp.matchReason}</p>

                  {/* Deadline + actions */}
                  <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#F3F1ED]">
                    {opp.deadline && (
                      <span className="text-[10px] text-[#F59E0B] flex items-center gap-1 font-medium">
                        <Clock size={9} /> {opp.deadline}
                      </span>
                    )}
                    <div className="ml-auto flex gap-2">
                      <button
                        onClick={() => setDismissedCards(s => { const n = new Set(s); n.add(opp.id); return n; })}
                        className="w-7 h-7 rounded-full border border-[#E8E5DF] flex items-center justify-center hover:border-[#EF4444]/50 hover:text-[#EF4444] text-[#D4D0C8] transition-colors"
                      >
                        <X size={11} />
                      </button>
                      <button
                        onClick={() => setSavedCards(s => { const n = new Set(s); n.has(opp.id) ? n.delete(opp.id) : n.add(opp.id); return n; })}
                        className={`px-3 h-7 rounded-full text-[10px] font-medium transition-colors border ${savedCards.has(opp.id) ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#5B4EFF] text-[#5B4EFF] hover:bg-[#5B4EFF]/5'}`}
                      >
                        {savedCards.has(opp.id) ? '✓ Saved' : 'Save'}
                      </button>
                      <button className="flex items-center gap-1 px-3 h-7 rounded-full text-[10px] font-semibold bg-[#1A1917] text-white hover:bg-[#3A3835] transition-colors">
                        Apply <ChevronRight size={9} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Match timeline */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-sm font-bold text-[#1A1917] mb-4 flex items-center gap-2">
                <Sparkles size={14} className="text-[#5B4EFF]" /> Match Activity Timeline
              </p>
              <div className="flex flex-col gap-3">
                {MATCH_TIMELINE.map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5" style={{ backgroundColor: item.color }} />
                    <div>
                      <p className="text-[12px] text-[#1A1917]">{item.event}</p>
                      <p className="text-[10px] text-[#9B9994] mt-0.5">{item.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
