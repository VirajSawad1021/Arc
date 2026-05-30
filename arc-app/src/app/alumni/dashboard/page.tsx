'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Users, TrendingUp, Globe2, MessageSquare, Calendar, ArrowRight, Briefcase, Award } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';

const MENTEES = [
  { id: '1', name: 'Aryan Mehta', year: 'B.Tech 3rd Year', area: 'Machine Learning', avatar: 'AM', lastActive: '2h ago', progress: 72 },
  { id: '2', name: 'Priya Sharma', year: 'B.Tech 2nd Year', area: 'Systems Design', avatar: 'PS', lastActive: '1d ago', progress: 55 },
  { id: '3', name: 'Dev Patel', year: 'M.Tech 1st Year', area: 'NLP Research', avatar: 'DP', lastActive: '3d ago', progress: 88 },
];

const CAREER_POSTS = [
  { id: '1', title: 'My journey from BITS to Google DeepMind', likes: 234, comments: 41, time: '3d ago', badge: '🏆 Featured' },
  { id: '2', title: 'How I cracked the GSoC application — tips that actually worked', likes: 189, comments: 27, time: '1w ago', badge: null },
  { id: '3', title: 'Building my first research paper in 6 months', likes: 412, comments: 63, time: '2w ago', badge: '🔥 Trending' },
];

const UPCOMING = [
  { id: '1', type: 'session', label: 'Mentoring session with Aryan Mehta', time: 'Tomorrow 4:00 PM' },
  { id: '2', type: 'event', label: 'Alumni Networking Mixer — Virtual', time: 'Mar 2, 6:00 PM' },
  { id: '3', type: 'review', label: 'Review Dev\'s research proposal draft', time: 'Mar 4, by end of day' },
];

export default function AlumniDashboardPage() {
  const { name } = useUser();
  const [activeTab, setActiveTab] = useState<'mentees' | 'posts'>('mentees');

  return (
    <AppLayout role="alumni">
      <div className="p-6 max-w-[1300px]">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">
              Welcome back{name ? `, ${name.split(' ')[0]}` : ''} 👋
            </h1>
            <p className="text-sm text-[#9B9994] mt-0.5">Alumni Hub — mentor, share, and connect</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/alumni/mentorship" className="flex items-center gap-1.5 text-sm font-semibold text-white bg-[#5B4EFF] rounded-xl px-4 py-2 hover:bg-[#4B3EEF] transition-colors">
              <Users size={14} /> New mentee session
            </Link>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Active Mentees', value: 3, icon: <Users size={14} />, color: '#5B4EFF' },
            { label: 'Sessions This Month', value: 11, icon: <Calendar size={14} />, color: '#22C55E' },
            { label: 'Career Posts', value: 8, icon: <TrendingUp size={14} />, color: '#F59E0B' },
            { label: 'Profile Views', value: '1.2K', icon: <Globe2 size={14} />, color: '#0EA5E9' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-[#E8E5DF] px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <span style={{ color: s.color }}>{s.icon}</span>
                <p className="text-[11px] font-medium text-[#9B9994] uppercase tracking-wide">{s.label}</p>
              </div>
              <span className="text-2xl font-bold text-[#1A1917]">{s.value}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
          {/* Left: mentees + posts tabs */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden">
              {/* Tab bar */}
              <div className="flex border-b border-[#E8E5DF]">
                {(['mentees', 'posts'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-3 text-xs font-semibold capitalize transition-colors ${activeTab === tab ? 'text-[#5B4EFF] border-b-2 border-[#5B4EFF]' : 'text-[#9B9994] hover:text-[#6B6860]'}`}
                  >
                    {tab === 'mentees' ? `My Mentees (${MENTEES.length})` : `Career Posts (${CAREER_POSTS.length})`}
                  </button>
                ))}
              </div>

              {activeTab === 'mentees' && (
                <div className="divide-y divide-[#F0EEE9]">
                  {MENTEES.map(m => (
                    <div key={m.id} className="flex items-center gap-4 px-5 py-4 hover:bg-[#FAFAF8] transition-colors">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {m.avatar}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#1A1917]">{m.name}</p>
                        <p className="text-[11px] text-[#9B9994]">{m.year} · {m.area}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden max-w-[120px]">
                            <div className="h-full bg-[#5B4EFF] rounded-full" style={{ width: `${m.progress}%` }} />
                          </div>
                          <span className="text-[10px] text-[#5B4EFF] font-semibold">{m.progress}% on track</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-[10px] text-[#9B9994]">{m.lastActive}</p>
                        <button className="mt-1 text-[11px] font-semibold text-[#5B4EFF] hover:underline">Message</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'posts' && (
                <div className="divide-y divide-[#F0EEE9]">
                  {CAREER_POSTS.map(post => (
                    <div key={post.id} className="px-5 py-4 hover:bg-[#FAFAF8] transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          {post.badge && (
                            <span className="text-[10px] font-semibold text-[#5B4EFF] bg-[#EEF0FF] rounded-full px-2 py-0.5 mb-1.5 inline-block">
                              {post.badge}
                            </span>
                          )}
                          <p className="text-sm font-medium text-[#1A1917]">{post.title}</p>
                          <p className="text-[10px] text-[#9B9994] mt-1">
                            {post.likes} likes · {post.comments} comments · {post.time}
                          </p>
                        </div>
                        <ArrowRight size={14} className="text-[#D4D0C8] flex-shrink-0 mt-1" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: upcoming + orbit links */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <h3 className="font-semibold text-sm text-[#1A1917] mb-3">Upcoming</h3>
              <div className="flex flex-col gap-3">
                {UPCOMING.map(u => (
                  <div key={u.id} className="flex items-start gap-2.5">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${u.type === 'session' ? 'bg-[#5B4EFF]' : u.type === 'event' ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'}`} />
                    <div>
                      <p className="text-xs font-medium text-[#1A1917] leading-snug">{u.label}</p>
                      <p className="text-[10px] text-[#9B9994] mt-0.5">{u.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#5B4EFF]/8 to-[#A855F7]/8 border border-[#5B4EFF]/20 rounded-xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-2 flex items-center gap-2">
                <Globe2 size={13} className="text-[#5B4EFF]" /> Open Orbit
              </p>
              <p className="text-[11px] text-[#6B6860] mb-3 leading-relaxed">
                Your profile is visible to students in Open Orbit. 347 views this week.
              </p>
              <Link href="/open-orbit" className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5B4EFF] bg-white border border-[#5B4EFF]/30 rounded-lg px-3 py-2 hover:bg-[#5B4EFF]/5 transition-colors">
                View your broadcast <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
