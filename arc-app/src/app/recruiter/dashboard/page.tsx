'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Users, Search, Sparkles, TrendingUp, Filter, ArrowRight, Globe2, Star } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';

const CANDIDATE_HIGHLIGHTS = [
  { id: '1', name: 'Aryan Mehta', institution: 'IIT Bombay', area: 'ML / AI Research', match: 97, skills: ['PyTorch', 'LangChain', 'Systems Design'], avatar: 'AM', badges: ['Hackathon Winner', 'Research Published'] },
  { id: '2', name: 'Priya Nair', institution: 'BITS Pilani', area: 'Full Stack + ML', match: 93, skills: ['Next.js', 'Python', 'FastAPI'], avatar: 'PN', badges: ['GSoC Contributor'] },
  { id: '3', name: 'Rohan Das', institution: 'NIT Trichy', area: 'Systems / Distributed', match: 89, skills: ['Go', 'Kubernetes', 'gRPC'], avatar: 'RD', badges: ['OpenSource Maintainer'] },
  { id: '4', name: 'Sneha Iyer', institution: 'IIT Delhi', area: 'NLP Research', match: 86, skills: ['HuggingFace', 'CUDA', 'Research'], avatar: 'SI', badges: ['NeurIPS Volunteer'] },
];

const MY_POSTS = [
  { id: '1', title: 'ML Research Intern — Spring 2026', applicants: 34, status: 'active', deadline: 'Mar 10' },
  { id: '2', title: 'Backend Engineer Intern — Summer 2026', applicants: 67, status: 'active', deadline: 'Apr 1' },
];

export default function RecruiterDashboardPage() {
  const { name } = useUser();
  const [query, setQuery] = useState('');

  const filtered = CANDIDATE_HIGHLIGHTS.filter(c =>
    !query || c.name.toLowerCase().includes(query.toLowerCase()) ||
    c.area.toLowerCase().includes(query.toLowerCase()) ||
    c.skills.some(s => s.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <AppLayout role="recruiter">
      <div className="p-6 max-w-[1300px]">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">
              Welcome{name ? `, ${name.split(' ')[0]}` : ''} 👋
            </h1>
            <p className="text-sm text-[#9B9994] mt-0.5">Browse AI-matched student profiles and post opportunities</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/recruiter/post" className="flex items-center gap-1.5 text-sm font-semibold text-white bg-[#5B4EFF] rounded-xl px-4 py-2 hover:bg-[#4B3EEF] transition-colors">
              <Sparkles size={14} /> Post Opportunity
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Active Listings', value: 2, color: '#5B4EFF' },
            { label: 'Total Applicants', value: 101, color: '#22C55E' },
            { label: 'Profile Matches', value: '2.4K', color: '#F59E0B' },
            { label: 'Profiles Saved', value: 18, color: '#0EA5E9' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-[#E8E5DF] px-4 py-3 shadow-sm">
              <p className="text-[11px] font-medium text-[#9B9994] uppercase tracking-wide mb-1">{s.label}</p>
              <span className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-4">
          {/* Left: candidate browser */}
          <div className="flex flex-col gap-4">
            {/* Search */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] px-4 py-3 flex items-center gap-3">
              <Search size={14} className="text-[#9B9994] flex-shrink-0" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by name, skill, or area…"
                className="flex-1 text-sm text-[#1A1917] outline-none placeholder:text-[#D4D0C8]"
              />
              <button className="flex items-center gap-1.5 text-xs text-[#6B6860] border border-[#E8E5DF] rounded-lg px-3 py-1.5 hover:bg-[#F3F1ED] transition-colors">
                <Filter size={11} /> Filters
              </button>
            </div>

            {/* Top candidates */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E5DF]">
                <div>
                  <h2 className="font-semibold text-sm text-[#1A1917]">AI-Matched Profiles</h2>
                  <p className="text-[11px] text-[#9B9994]">Ranked by match score to your posted positions</p>
                </div>
                <Link href="/recruiter/profiles" className="text-xs font-medium text-[#5B4EFF] hover:underline">
                  View all →
                </Link>
              </div>
              <div className="divide-y divide-[#F0EEE9]">
                {filtered.map(c => (
                  <div key={c.id} className="flex items-center gap-4 px-5 py-4 hover:bg-[#FAFAF8] transition-colors">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {c.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[#1A1917]">{c.name}</p>
                        {c.badges.slice(0, 1).map(b => (
                          <span key={b} className="text-[9px] font-semibold bg-[#FFFBEB] text-[#D97706] rounded-full px-2 py-0.5">{b}</span>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#9B9994]">{c.institution} · {c.area}</p>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {c.skills.map(s => (
                          <span key={s} className="text-[10px] bg-[#EEF0FF] text-[#5B4EFF] rounded-full px-2 py-0.5">{s}</span>
                        ))}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Star size={10} className="text-[#F59E0B] fill-[#F59E0B]" />
                        <span className="text-sm font-bold text-[#22C55E]">{c.match}%</span>
                      </div>
                      <button className="mt-1.5 text-[11px] font-semibold text-[#5B4EFF] border border-[#5B4EFF]/30 rounded-lg px-2.5 py-1 hover:bg-[#EEF0FF] transition-colors">
                        Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: my listings */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <h3 className="font-semibold text-sm text-[#1A1917] mb-3">My Listings</h3>
              <div className="flex flex-col gap-3">
                {MY_POSTS.map(p => (
                  <div key={p.id} className="rounded-xl border border-[#E8E5DF] bg-[#FAFAF8] p-3">
                    <p className="text-xs font-semibold text-[#1A1917] leading-snug">{p.title}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] text-[#22C55E] font-semibold bg-[#F0FDF4] rounded-full px-2 py-0.5">● {p.status}</span>
                      <span className="text-[10px] text-[#9B9994]">{p.deadline}</span>
                    </div>
                    <p className="text-[10px] text-[#9B9994] mt-1">{p.applicants} applicants</p>
                  </div>
                ))}
                <Link href="/recruiter/post" className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5B4EFF] border border-dashed border-[#5B4EFF]/40 rounded-xl px-3 py-2.5 hover:bg-[#EEF0FF] transition-colors">
                  + Post new opportunity
                </Link>
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#5B4EFF]/8 to-[#A855F7]/8 border border-[#5B4EFF]/20 rounded-xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-2">ARC MATCH active</p>
              <p className="text-[11px] text-[#6B6860] mb-3 leading-relaxed">
                Your listings are being matched against 45,000+ student profiles across 18 universities.
              </p>
              <Link href="/arc-match" className="flex items-center gap-1 text-xs font-semibold text-[#5B4EFF] hover:underline">
                View match activity <ArrowRight size={11} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
