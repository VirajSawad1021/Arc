'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Users, Video, MessageSquare, Calendar, ArrowRight, Clock, TrendingUp } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';

const MENTEES = [
  { id: '1', name: 'Kavya Reddy', role: 'B.Tech 4th Year · IIT Hyderabad', topic: 'ML research career path', avatar: 'KR', nextSession: 'Tomorrow 5 PM', messagesUnread: 2 },
  { id: '2', name: 'Aditya Kumar', role: 'M.Tech 1st Year · NIT Warangal', topic: 'Transitioning to product roles', avatar: 'AK', nextSession: 'Mar 3, 3 PM', messagesUnread: 0 },
  { id: '3', name: 'Riya Singh', role: 'B.Tech 3rd Year · BITS Goa', topic: 'Research publication guidance', avatar: 'RS', nextSession: 'Mar 7, 11 AM', messagesUnread: 1 },
];

const PAST_SESSIONS = [
  { id: '1', mentee: 'Kavya Reddy', topic: 'SOP review + PhD application strategy', date: 'Feb 18', duration: '52 min', rating: 5 },
  { id: '2', mentee: 'Aditya Kumar', topic: 'Product management resources + roadmap', date: 'Feb 14', duration: '38 min', rating: 4 },
];

export default function MentorDashboardPage() {
  const { name } = useUser();

  return (
    <AppLayout role="mentor">
      <div className="p-6 max-w-[1300px]">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">
              Hey{name ? `, ${name.split(' ')[0]}` : ''} 👋
            </h1>
            <p className="text-sm text-[#9B9994] mt-0.5">Mentor Dashboard — guide the next generation</p>
          </div>
          <Link href="/mentor/sessions" className="flex items-center gap-1.5 text-sm font-semibold text-white bg-[#5B4EFF] rounded-xl px-4 py-2 hover:bg-[#4B3EEF] transition-colors">
            <Video size={14} /> Schedule session
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Active Mentees', value: 3, color: '#5B4EFF' },
            { label: 'Sessions Done', value: 24, color: '#22C55E' },
            { label: 'Hours Mentored', value: '18.5h', color: '#F59E0B' },
            { label: 'Avg Rating', value: '4.9★', color: '#0EA5E9' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-[#E8E5DF] px-4 py-3 shadow-sm">
              <p className="text-[11px] font-medium text-[#9B9994] uppercase tracking-wide mb-1">{s.label}</p>
              <span className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
          {/* Mentees */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E5DF]">
              <h2 className="font-semibold text-sm text-[#1A1917]">My Mentees</h2>
              <Link href="/mentor/mentees" className="text-xs font-medium text-[#5B4EFF] hover:underline">Manage →</Link>
            </div>
            <div className="divide-y divide-[#F0EEE9]">
              {MENTEES.map(m => (
                <div key={m.id} className="flex items-center gap-4 px-5 py-4 hover:bg-[#FAFAF8] transition-colors">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {m.avatar}
                    </div>
                    {m.messagesUnread > 0 && (
                      <div className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#EF4444] rounded-full flex items-center justify-center">
                        <span className="text-white text-[9px] font-bold">{m.messagesUnread}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#1A1917]">{m.name}</p>
                    <p className="text-[11px] text-[#9B9994]">{m.role}</p>
                    <p className="text-[10px] text-[#6B6860] mt-0.5 italic">"{m.topic}"</p>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className="text-[10px] text-[#9B9994]">Next session</p>
                    <p className="text-xs font-semibold text-[#5B4EFF]">{m.nextSession}</p>
                    <button className="mt-1 text-[10px] text-[#6B6860] border border-[#E8E5DF] rounded-lg px-2 py-0.5 hover:bg-[#F3F1ED] transition-colors">Message</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right col */}
          <div className="flex flex-col gap-4">
            {/* Past sessions */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <h3 className="font-semibold text-sm text-[#1A1917] mb-3">Recent Sessions</h3>
              <div className="flex flex-col gap-3">
                {PAST_SESSIONS.map(s => (
                  <div key={s.id} className="rounded-xl border border-[#F0EEE9] bg-[#FAFAF8] p-3">
                    <p className="text-xs font-semibold text-[#1A1917] leading-snug">{s.topic}</p>
                    <p className="text-[10px] text-[#9B9994] mt-0.5">with {s.mentee}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] text-[#9B9994] flex items-center gap-1"><Clock size={9} /> {s.duration}</span>
                      <span className="text-[10px] font-semibold text-[#F59E0B]">{'★'.repeat(s.rating)}</span>
                      <span className="text-[10px] text-[#9B9994]">{s.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Open Orbit prompt */}
            <div className="bg-gradient-to-br from-[#5B4EFF]/8 to-[#A855F7]/8 border border-[#5B4EFF]/20 rounded-xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-1 flex items-center gap-2">
                <TrendingUp size={13} className="text-[#5B4EFF]" /> Your impact
              </p>
              <p className="text-[11px] text-[#6B6860] leading-relaxed">
                3 of your mentees have improved their ARC wellness score by 15+ points this month.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
