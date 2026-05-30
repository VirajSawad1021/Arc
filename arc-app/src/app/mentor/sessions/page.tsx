'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Calendar, Clock, Video, Plus, CheckCircle, XCircle } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { SkeletonCard } from '@/components/ui/Skeleton';

type Session = {
  id: string;
  mentee: string;
  topic: string;
  date: string;
  time: string;
  duration: number;
  status: 'upcoming' | 'completed' | 'cancelled';
  notes?: string;
  link?: string;
};

const MOCK_SESSIONS: Session[] = [
  { id: '1', mentee: 'Kabir Mathur', topic: 'ML project review + portfolio advice', date: 'Jul 12, 2025', time: '5:00 PM', duration: 60, status: 'upcoming', link: 'https://meet.google.com/abc-xyz' },
  { id: '2', mentee: 'Sanya Bose', topic: 'Full-stack project architecture session', date: 'Jul 14, 2025', time: '3:30 PM', duration: 45, status: 'upcoming', link: 'https://meet.google.com/def-uvw' },
  { id: '3', mentee: 'Neha Rawat', topic: 'PM interview simulation — case study', date: 'Jul 15, 2025', time: '6:00 PM', duration: 90, status: 'upcoming' },
  { id: '4', mentee: 'Kabir Mathur', topic: 'Kaggle competition strategy', date: 'Jul 5, 2025', time: '4:00 PM', duration: 60, status: 'completed', notes: 'Covered feature engineering and ensemble approaches. Kabir is making great progress.' },
  { id: '5', mentee: 'Sanya Bose', topic: 'Auth flow + deployment setup', date: 'Jul 3, 2025', time: '3:00 PM', duration: 45, status: 'completed', notes: 'Set up Next.js + Supabase auth. Discussed CI/CD with Vercel.' },
  { id: '6', mentee: 'Tarun Khanna', topic: 'Intro meeting + goal setting', date: 'Jul 1, 2025', time: '2:00 PM', duration: 30, status: 'completed', notes: 'First session. Set 3-month goals: rating 1800 and first placement shortlist.' },
  { id: '7', mentee: 'Neha Rawat', topic: 'Product roadmap workshop', date: 'Jun 28, 2025', time: '5:30 PM', duration: 60, status: 'cancelled' },
];

const STATUS_META = {
  upcoming: { label: 'Upcoming', color: 'bg-[#5B4EFF]/10 text-[#5B4EFF]', icon: <Clock size={11} /> },
  completed: { label: 'Completed', color: 'bg-[#22C55E]/10 text-[#22C55E]', icon: <CheckCircle size={11} /> },
  cancelled: { label: 'Cancelled', color: 'bg-[#E8E5DF] text-[#9B9994]', icon: <XCircle size={11} /> },
};

export default function MentorSessionsPage() {
  const { role } = useUser();
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [showSchedule, setShowSchedule] = useState(false);
  const [form, setForm] = useState({ mentee: '', topic: '', date: '', time: '', duration: '60' });
  const [scheduled, setScheduled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/mentor-sessions')
      .then(r => r.json())
      .then(() => { /* data comes from MOCK_SESSIONS for now */ })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = MOCK_SESSIONS.filter(s => filter === 'all' || s.status === filter);
  const upcoming = MOCK_SESSIONS.filter(s => s.status === 'upcoming');
  const completed = MOCK_SESSIONS.filter(s => s.status === 'completed');

  const handleSchedule = () => {
    if (!form.mentee || !form.date || !form.time) return;
    setScheduled(true);
    setTimeout(() => { setShowSchedule(false); setScheduled(false); setForm({ mentee: '', topic: '', date: '', time: '', duration: '60' }); }, 2500);
  };

  return (
    <AppLayout role={role}>
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">Sessions</h1>
            <p className="text-sm text-[#9B9994] mt-1">{upcoming.length} upcoming · {completed.length} completed</p>
          </div>
          <button onClick={() => setShowSchedule(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors">
            <Plus size={15} /> Schedule Session
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Total Sessions', value: MOCK_SESSIONS.filter(s => s.status !== 'cancelled').length },
            { label: 'Hours Mentored', value: `${Math.round(MOCK_SESSIONS.filter(s => s.status === 'completed').reduce((a, s) => a + s.duration, 0) / 60)}h` },
            { label: 'This Month', value: upcoming.length + 3 },
          ].map(stat => (
            <div key={stat.label} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 text-center">
              <p className="text-3xl font-bold text-[#1A1917]">{stat.value}</p>
              <p className="text-xs text-[#9B9994] mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-5">
          {(['all', 'upcoming', 'completed', 'cancelled'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors ${filter === f ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860] hover:bg-[#E8E5DF]'}`}>
              {f}
            </button>
          ))}
        </div>

        {/* Sessions list */}
        {loading ? (
          <div className="flex flex-col gap-3">
            {[1,2,3,4].map(i => <SkeletonCard key={i} rows={2} />)}
          </div>
        ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(s => (
            <div key={s.id} className={`bg-white border rounded-2xl p-4 ${s.status === 'upcoming' ? 'border-[#5B4EFF]/30' : 'border-[#E8E5DF]'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-sm text-[#1A1917]">{s.mentee}</p>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-1 ${STATUS_META[s.status].color}`}>
                      {STATUS_META[s.status].icon} {STATUS_META[s.status].label}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B6860] mb-2">{s.topic}</p>
                  <div className="flex items-center gap-3 text-xs text-[#9B9994]">
                    <span className="flex items-center gap-1"><Calendar size={11} /> {s.date}</span>
                    <span className="flex items-center gap-1"><Clock size={11} /> {s.time}</span>
                    <span>{s.duration} min</span>
                  </div>
                  {s.notes && (
                    <p className="text-xs text-[#6B6860] italic mt-2 border-t border-[#F0EEE8] pt-2">{s.notes}</p>
                  )}
                </div>
                {s.status === 'upcoming' && s.link && (
                  <a href={s.link} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-2 bg-[#22C55E]/10 text-[#22C55E] rounded-xl text-xs font-semibold hover:bg-[#22C55E]/20 flex-shrink-0">
                    <Video size={12} /> Join
                  </a>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-[#9B9994]">
              <Calendar size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No {filter !== 'all' ? filter : ''} sessions found</p>
            </div>
          )}
        </div>
        )}

        {/* Schedule modal */}
        {showSchedule && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl">
              <h3 className="font-bold text-[#1A1917] mb-4">Schedule a Session</h3>
              {scheduled ? (
                <p className="text-center text-[#22C55E] font-semibold py-4">✓ Session scheduled!</p>
              ) : (
                <>
                  <div className="flex flex-col gap-3 mb-4">
                    <input value={form.mentee} onChange={e => setForm(f => ({ ...f, mentee: e.target.value }))} placeholder="Mentee name"
                      className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]" />
                    <input value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} placeholder="Session topic"
                      className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]" />
                    <div className="flex gap-2">
                      <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                        className="flex-1 text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]" />
                      <input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                        className="flex-1 text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]" />
                    </div>
                    <select value={form.duration} onChange={e => setForm(f => ({ ...f, duration: e.target.value }))}
                      className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]">
                      {['30', '45', '60', '90'].map(d => <option key={d} value={d}>{d} minutes</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setShowSchedule(false)} className="flex-1 py-2.5 rounded-xl border border-[#E8E5DF] text-sm font-semibold text-[#6B6860] hover:bg-[#F8F7F4]">Cancel</button>
                    <button onClick={handleSchedule} className="flex-1 py-2.5 rounded-xl bg-[#5B4EFF] text-white text-sm font-semibold hover:bg-[#4840D4]">Confirm</button>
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
