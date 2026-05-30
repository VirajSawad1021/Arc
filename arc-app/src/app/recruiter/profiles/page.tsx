'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Search, Filter, Star, MapPin, BookOpen, Briefcase, ChevronRight, X } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { SkeletonTable } from '@/components/ui/Skeleton';

type Candidate = {
  id: string;
  name: string;
  institution: string;
  degree: string;
  year: number;
  gpa: number;
  skills: string[];
  match: number;
  location: string;
  open: boolean;
};

const MOCK_CANDIDATES: Candidate[] = [
  { id: '1', name: 'Arjun Mehta', institution: 'IIT Bombay', degree: 'B.Tech CSE', year: 3, gpa: 9.1, skills: ['React', 'Go', 'ML', 'GraphQL'], match: 97, location: 'Mumbai', open: true },
  { id: '2', name: 'Priya Nair', institution: 'BITS Pilani', degree: 'M.Sc Data Science', year: 1, gpa: 8.7, skills: ['Python', 'SQL', 'Tableau', 'PyTorch'], match: 92, location: 'Goa', open: true },
  { id: '3', name: 'Rahul Desai', institution: 'NIT Surathkal', degree: 'B.Tech ECE', year: 4, gpa: 8.4, skills: ['C++', 'FPGA', 'Verilog', 'MATLAB'], match: 85, location: 'Mangalore', open: true },
  { id: '4', name: 'Sneha Kulkarni', institution: 'IIIT Hyderabad', degree: 'B.Tech CSE', year: 2, gpa: 9.3, skills: ['TypeScript', 'Node.js', 'Docker', 'AWS'], match: 91, location: 'Hyderabad', open: true },
  { id: '5', name: 'Karan Joshi', institution: 'VIT Vellore', degree: 'B.Tech Mech', year: 4, gpa: 7.9, skills: ['SolidWorks', 'ANSYS', 'Lean', 'AutoCAD'], match: 74, location: 'Chennai', open: false },
  { id: '6', name: 'Ananya Singh', institution: 'Delhi University', degree: 'BBA', year: 3, gpa: 8.2, skills: ['Marketing', 'Excel', 'Canva', 'HubSpot'], match: 68, location: 'Delhi', open: true },
];

const SKILL_FILTERS = ['React', 'Python', 'ML', 'Node.js', 'SQL', 'TypeScript', 'Go', 'Java'];

export default function RecruiterProfilesPage() {
  const { role } = useUser();
  const [query, setQuery] = useState('');
  const [minMatch, setMinMatch] = useState(0);
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [contacted, setContacted] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate an initial API fetch for candidates
    const t = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(t);
  }, []);

  const toggleSkill = (s: string) =>
    setActiveSkills(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const filtered = MOCK_CANDIDATES.filter(c => {
    if (!c.open) return false;
    if (query && !c.name.toLowerCase().includes(query.toLowerCase()) && !c.skills.some(sk => sk.toLowerCase().includes(query.toLowerCase()))) return false;
    if (c.match < minMatch) return false;
    if (activeSkills.length > 0 && !activeSkills.some(s => c.skills.includes(s))) return false;
    return true;
  });

  return (
    <AppLayout role={role}>
      <div className="max-w-6xl mx-auto px-6 py-8 flex gap-6">
        {/* Left panel */}
        <div className="flex-1 min-w-0">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-[#1A1917]">Browse Candidates</h1>
            <p className="text-sm text-[#9B9994] mt-1">AI-matched students open to opportunities</p>
          </div>

          {/* Search + filters */}
          <div className="flex gap-3 mb-4">
            <div className="flex-1 relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B9994]" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search name or skill…"
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#E8E5DF] rounded-xl outline-none focus:border-[#5B4EFF] bg-white"
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-[#4A4845]">
              <Filter size={13} />
              <span>Min match</span>
              <select value={minMatch} onChange={e => setMinMatch(Number(e.target.value))} className="border border-[#E8E5DF] rounded-lg px-2 py-1.5 text-xs outline-none">
                {[0, 70, 80, 90].map(v => <option key={v} value={v}>{v > 0 ? `${v}%+` : 'Any'}</option>)}
              </select>
            </div>
          </div>

          {/* Skill chips */}
          <div className="flex flex-wrap gap-1.5 mb-5">
            {SKILL_FILTERS.map(s => (
              <button key={s} onClick={() => toggleSkill(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${activeSkills.includes(s) ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860] hover:bg-[#E8E5DF]'}`}>
                {s}
              </button>
            ))}
            {activeSkills.length > 0 && (
              <button onClick={() => setActiveSkills([])} className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#EF4444] bg-[#FEE2E2] hover:bg-[#FECACA]">
                Clear
              </button>
            )}
          </div>

          {/* Results */}
          {loading ? (
            <SkeletonTable rows={5} />
          ) : (
            <>
              <p className="text-xs text-[#9B9994] mb-3">{filtered.length} candidate{filtered.length !== 1 ? 's' : ''} found</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map(c => (
              <button key={c.id} onClick={() => setSelected(c)}
                className={`text-left p-4 rounded-2xl border-2 transition-all hover:shadow-sm ${selected?.id === c.id ? 'border-[#5B4EFF] bg-[#5B4EFF]/3' : 'border-[#E8E5DF] bg-white'}`}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-sm text-[#1A1917]">{c.name}</p>
                    <p className="text-xs text-[#9B9994]">{c.degree} · Year {c.year}</p>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${c.match >= 90 ? 'bg-[#22C55E]/10 text-[#22C55E]' : c.match >= 80 ? 'bg-[#F59E0B]/10 text-[#F59E0B]' : 'bg-[#E8E5DF] text-[#6B6860]'}`}>
                    {c.match}% match
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-[#6B6860] mb-2">
                  <BookOpen size={11} /> {c.institution}
                  <span className="mx-1">·</span>
                  <MapPin size={11} /> {c.location}
                  <span className="mx-1">·</span>
                  <Star size={11} /> {c.gpa} GPA
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.skills.slice(0, 3).map(sk => (
                    <span key={sk} className="px-1.5 py-0.5 bg-[#F0EEE8] text-[#4A4845] rounded text-[10px]">{sk}</span>
                  ))}
                  {c.skills.length > 3 && <span className="text-[10px] text-[#9B9994]">+{c.skills.length - 3} more</span>}
                </div>
              </button>
            ))}
          </div>
          </>
          )}
        </div>

        {/* Right panel — profile detail */}
        {selected && (
          <div className="w-72 flex-shrink-0">
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 sticky top-8">
              <div className="flex items-center justify-between mb-4">
                <p className="font-bold text-[#1A1917]">{selected.name}</p>
                <button onClick={() => setSelected(null)} className="text-[#9B9994] hover:text-[#1A1917]"><X size={14} /></button>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white font-bold text-xl mb-3 mx-auto">
                {selected.name.split(' ').map(w => w[0]).join('')}
              </div>
              <p className="text-center text-sm font-semibold text-[#1A1917]">{selected.degree}</p>
              <p className="text-center text-xs text-[#9B9994] mb-4">{selected.institution} · Year {selected.year}</p>
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="bg-[#F8F7F4] rounded-xl p-2.5 text-center">
                  <p className="text-lg font-bold text-[#1A1917]">{selected.gpa}</p>
                  <p className="text-[10px] text-[#9B9994]">GPA</p>
                </div>
                <div className="bg-[#F8F7F4] rounded-xl p-2.5 text-center">
                  <p className="text-lg font-bold text-[#22C55E]">{selected.match}%</p>
                  <p className="text-[10px] text-[#9B9994]">AI Match</p>
                </div>
              </div>
              <p className="text-xs font-semibold text-[#4A4845] mb-2">Skills</p>
              <div className="flex flex-wrap gap-1 mb-5">
                {selected.skills.map(sk => (
                  <span key={sk} className="px-2 py-0.5 bg-[#EEF2FF] text-[#5B4EFF] rounded-lg text-xs">{sk}</span>
                ))}
              </div>
              <button
                onClick={() => setContacted(prev => [...prev, selected.id])}
                disabled={contacted.includes(selected.id)}
                className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] disabled:opacity-60 transition-colors flex items-center justify-center gap-2">
                {contacted.includes(selected.id) ? '✓ Request Sent' : (<><Briefcase size={14} /> Reach Out</>)}
              </button>
              <p className="text-[10px] text-[#9B9994] text-center mt-2">Message sent via ARC inbox</p>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
