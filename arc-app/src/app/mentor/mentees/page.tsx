'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Plus, MessageCircle, Calendar, TrendingUp, X, Search } from 'lucide-react';
import { useUser } from '@/hooks/useUser';

type Mentee = {
  id: string;
  name: string;
  institution: string;
  year: number;
  focus: string;
  sessions: number;
  progress: number;
  lastActive: string;
  goals: string[];
  status: 'active' | 'new' | 'inactive';
};

const INITIAL_MENTEES: Mentee[] = [
  { id: '1', name: 'Kabir Mathur', institution: 'IIT Madras', year: 2, focus: 'Machine Learning', sessions: 7, progress: 68, lastActive: 'Today', goals: ['Land ML internship', 'Kaggle Top 10%', 'Research paper'], status: 'active' },
  { id: '2', name: 'Sanya Bose', institution: 'BITS Pilani', year: 3, focus: 'Full-stack Dev', sessions: 5, progress: 45, lastActive: 'Yesterday', goals: ['Build SaaS product', 'OSS contributions'], status: 'active' },
  { id: '3', name: 'Tarun Khanna', institution: 'DTU Delhi', year: 1, focus: 'DSA & Placements', sessions: 1, progress: 12, lastActive: '3 days ago', goals: ['Crack interview prep', 'Rating 1800+ on Codeforces'], status: 'new' },
  { id: '4', name: 'Neha Rawat', institution: 'Manipal University', year: 4, focus: 'Product Management', sessions: 9, progress: 85, lastActive: 'This week', goals: ['PM role at startup', 'Launch side project'], status: 'active' },
];

export default function MentorMenteesPage() {
  const { role } = useUser();
  const [mentees, setMentees] = useState<Mentee[]>(INITIAL_MENTEES);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Mentee | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSent, setInviteSent] = useState(false);

  const filtered = mentees.filter(m =>
    !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.focus.toLowerCase().includes(search.toLowerCase())
  );

  const handleInvite = () => {
    if (!inviteEmail) return;
    setInviteSent(true);
    setTimeout(() => { setShowInvite(false); setInviteEmail(''); setInviteSent(false); }, 2500);
  };

  const STATUS_COLORS = { active: 'bg-[#22C55E]/10 text-[#22C55E]', new: 'bg-[#5B4EFF]/10 text-[#5B4EFF]', inactive: 'bg-[#E8E5DF] text-[#9B9994]' };

  return (
    <AppLayout role={role}>
      <div className="max-w-5xl mx-auto px-6 py-8 flex gap-6">
        {/* List */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-[#1A1917]">My Mentees</h1>
              <p className="text-sm text-[#9B9994] mt-1">{mentees.filter(m => m.status === 'active').length} active · {mentees.length} total</p>
            </div>
            <button onClick={() => setShowInvite(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors">
              <Plus size={15} /> Add Mentee
            </button>
          </div>

          {/* Search */}
          <div className="relative mb-5">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B9994]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search mentees or focus area…"
              className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#E8E5DF] rounded-xl outline-none focus:border-[#5B4EFF] bg-white" />
          </div>

          <div className="flex flex-col gap-3">
            {filtered.map(m => (
              <button key={m.id} onClick={() => setSelected(m)}
                className={`text-left p-4 rounded-2xl border-2 transition-all hover:shadow-sm ${selected?.id === m.id ? 'border-[#5B4EFF] bg-[#5B4EFF]/3' : 'border-[#E8E5DF] bg-white'}`}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    {m.name.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-[#1A1917]">{m.name}</p>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[m.status]}`}>{m.status}</span>
                    </div>
                    <p className="text-xs text-[#9B9994]">{m.institution} · Year {m.year} · {m.focus}</p>
                  </div>
                  <div className="text-right text-xs text-[#9B9994]">
                    <p>{m.sessions} sessions</p>
                    <p>{m.lastActive}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-[#F0EEE8] rounded-full h-1.5">
                    <div className="h-1.5 rounded-full bg-gradient-to-r from-[#5B4EFF] to-[#A855F7]" style={{ width: `${m.progress}%` }} />
                  </div>
                  <span className="text-[10px] font-semibold text-[#5B4EFF]">{m.progress}%</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-64 flex-shrink-0">
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 sticky top-8">
              <div className="flex items-center justify-between mb-4">
                <p className="font-bold text-sm text-[#1A1917]">{selected.name}</p>
                <button onClick={() => setSelected(null)} className="text-[#9B9994] hover:text-[#1A1917]"><X size={14} /></button>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white font-bold text-xl mb-3 mx-auto">
                {selected.name.split(' ').map(w => w[0]).join('')}
              </div>
              <p className="text-center text-sm font-semibold text-[#1A1917]">{selected.focus}</p>
              <p className="text-center text-xs text-[#9B9994] mb-4">{selected.institution} · Year {selected.year}</p>
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#6B6860]">Overall Progress</span>
                  <span className="font-semibold text-[#5B4EFF]">{selected.progress}%</span>
                </div>
                <div className="bg-[#F0EEE8] rounded-full h-2">
                  <div className="h-2 rounded-full bg-gradient-to-r from-[#5B4EFF] to-[#A855F7]" style={{ width: `${selected.progress}%` }} />
                </div>
              </div>
              <p className="text-xs font-semibold text-[#4A4845] mb-2">Goals</p>
              <div className="flex flex-col gap-1.5 mb-5">
                {selected.goals.map(g => (
                  <div key={g} className="flex items-start gap-1.5 text-xs text-[#6B6860]">
                    <span className="text-[#5B4EFF] mt-0.5">›</span> {g}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button className="flex-1 py-2 rounded-xl bg-[#5B4EFF] text-white text-xs font-semibold hover:bg-[#4840D4] flex items-center justify-center gap-1">
                  <MessageCircle size={12} /> Message
                </button>
                <button className="flex-1 py-2 rounded-xl bg-[#F0EEE8] text-[#6B6860] text-xs font-semibold hover:bg-[#E8E5DF] flex items-center justify-center gap-1">
                  <Calendar size={12} /> Schedule
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Invite modal */}
        {showInvite && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl">
              <h3 className="font-bold text-[#1A1917] mb-4">Invite a Mentee</h3>
              {inviteSent ? (
                <p className="text-center text-[#22C55E] font-semibold py-4">✓ Invitation sent!</p>
              ) : (
                <>
                  <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="student@institution.edu"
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
      </div>
    </AppLayout>
  );
}
