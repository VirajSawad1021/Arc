'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Users, Calendar, MessageCircle, Plus, ChevronRight, Star } from 'lucide-react';
import { useUser } from '@/hooks/useUser';

type Mentee = {
  id: string;
  name: string;
  institution: string;
  year: number;
  domain: string;
  sessions: number;
  nextSession: string | null;
  status: 'active' | 'pending' | 'completed';
  rating: number;
};

const MOCK_MENTEES: Mentee[] = [
  { id: '1', name: 'Aisha Kapoor', institution: 'BITS Pilani', year: 2, domain: 'Product Management', sessions: 6, nextSession: 'Jul 12 · 5:00 PM', status: 'active', rating: 4.8 },
  { id: '2', name: 'Rohan Sharma', institution: 'IIT Delhi', year: 3, domain: 'Software Engineering', sessions: 4, nextSession: 'Jul 14 · 3:30 PM', status: 'active', rating: 4.6 },
  { id: '3', name: 'Meera Iyer', institution: 'NIT Trichy', year: 4, domain: 'Data Science', sessions: 2, nextSession: null, status: 'pending', rating: 0 },
  { id: '4', name: 'Dev Patel', institution: 'IIIT Bangalore', year: 2, domain: 'UX Design', sessions: 8, nextSession: null, status: 'completed', rating: 4.9 },
];

const STATUS_COLORS = {
  active: 'bg-[#22C55E]/10 text-[#22C55E]',
  pending: 'bg-[#F59E0B]/10 text-[#F59E0B]',
  completed: 'bg-[#E8E5DF] text-[#6B6860]',
};

export default function AlumniMentorshipPage() {
  const { role } = useUser();
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDomain, setInviteDomain] = useState('');
  const [sent, setSent] = useState(false);

  const handleInvite = () => {
    if (!inviteEmail) return;
    setSent(true);
    setTimeout(() => { setShowInvite(false); setInviteEmail(''); setInviteDomain(''); setSent(false); }, 2500);
  };

  const active = MOCK_MENTEES.filter(m => m.status === 'active');
  const pending = MOCK_MENTEES.filter(m => m.status === 'pending');
  const completed = MOCK_MENTEES.filter(m => m.status === 'completed');

  return (
    <AppLayout role={role}>
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">Mentorship</h1>
            <p className="text-sm text-[#9B9994] mt-1">Manage your mentees and sessions</p>
          </div>
          <button onClick={() => setShowInvite(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors">
            <Plus size={15} /> Invite Mentee
          </button>
        </div>

        {/* Invite modal */}
        {showInvite && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl">
              <h3 className="font-bold text-[#1A1917] mb-4">Invite a Mentee</h3>
              {sent ? (
                <p className="text-center text-[#22C55E] font-semibold py-4">✓ Invitation sent!</p>
              ) : (
                <>
                  <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="student@institution.edu"
                    className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 mb-3 outline-none focus:border-[#5B4EFF]" />
                  <input value={inviteDomain} onChange={e => setInviteDomain(e.target.value)} placeholder="Domain / focus area"
                    className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 mb-4 outline-none focus:border-[#5B4EFF]" />
                  <div className="flex gap-2">
                    <button onClick={() => setShowInvite(false)} className="flex-1 py-2.5 rounded-xl border border-[#E8E5DF] text-sm font-semibold text-[#6B6860] hover:bg-[#F8F7F4]">Cancel</button>
                    <button onClick={handleInvite} className="flex-1 py-2.5 rounded-xl bg-[#5B4EFF] text-white text-sm font-semibold hover:bg-[#4840D4]">Send Invite</button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Active Mentees', value: active.length, color: 'text-[#22C55E]' },
            { label: 'Pending Requests', value: pending.length, color: 'text-[#F59E0B]' },
            { label: 'Completed', value: completed.length, color: 'text-[#9B9994]' },
          ].map(stat => (
            <div key={stat.label} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 text-center">
              <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
              <p className="text-xs text-[#9B9994] mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Active mentees */}
        <div className="mb-6">
          <p className="text-xs font-semibold text-[#9B9994] uppercase tracking-widest mb-3">Active Mentees</p>
          <div className="flex flex-col gap-3">
            {active.map(m => (
              <div key={m.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {m.name.split(' ').map(w => w[0]).join('')}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm text-[#1A1917]">{m.name}</p>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[m.status]}`}>{m.status}</span>
                  </div>
                  <p className="text-xs text-[#9B9994]">{m.institution} · Year {m.year} · {m.domain}</p>
                </div>
                <div className="text-right text-xs">
                  {m.nextSession ? (
                    <>
                      <div className="flex items-center gap-1 text-[#5B4EFF] font-medium justify-end">
                        <Calendar size={11} /> {m.nextSession}
                      </div>
                      <p className="text-[#9B9994] mt-0.5">{m.sessions} sessions done</p>
                    </>
                  ) : (
                    <p className="text-[#9B9994]">{m.sessions} sessions</p>
                  )}
                </div>
                <button className="p-1.5 rounded-lg hover:bg-[#F8F7F4] text-[#9B9994]">
                  <MessageCircle size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Pending */}
        {pending.length > 0 && (
          <div className="mb-6">
            <p className="text-xs font-semibold text-[#9B9994] uppercase tracking-widest mb-3">Pending Requests</p>
            <div className="flex flex-col gap-3">
              {pending.map(m => (
                <div key={m.id} className="bg-white border border-[#F59E0B]/30 rounded-2xl p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F59E0B] to-[#EF4444] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    {m.name.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-[#1A1917]">{m.name}</p>
                    <p className="text-xs text-[#9B9994]">{m.institution} · Year {m.year} · {m.domain}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-3 py-1.5 bg-[#22C55E]/10 text-[#22C55E] rounded-lg text-xs font-semibold hover:bg-[#22C55E]/20">Accept</button>
                    <button className="px-3 py-1.5 bg-[#F0EEE8] text-[#6B6860] rounded-lg text-xs font-semibold hover:bg-[#E8E5DF]">Decline</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed */}
        {completed.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-[#9B9994] uppercase tracking-widest mb-3">Completed</p>
            <div className="flex flex-col gap-3">
              {completed.map(m => (
                <div key={m.id} className="bg-[#F8F7F4] border border-[#E8E5DF] rounded-2xl p-4 flex items-center gap-4 opacity-80">
                  <div className="w-10 h-10 rounded-full bg-[#E8E5DF] flex items-center justify-center text-[#6B6860] font-bold text-sm flex-shrink-0">
                    {m.name.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm text-[#1A1917]">{m.name}</p>
                    <p className="text-xs text-[#9B9994]">{m.institution} · {m.domain} · {m.sessions} sessions</p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#F59E0B] font-semibold">
                    <Star size={12} fill="currentColor" /> {m.rating}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
