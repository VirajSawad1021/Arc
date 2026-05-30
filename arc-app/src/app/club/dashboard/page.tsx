'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Users, Calendar, Megaphone, TrendingUp, Plus, ChevronRight, Bell, Award, Zap, X, Check, Send } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

const CLUB_STATS = [
  { label: 'Members', value: '142', trend: '+8 this month', color: '#5B4EFF' },
  { label: 'Events This Sem', value: '11', trend: '3 upcoming', color: '#22C55E' },
  { label: 'Applications', value: '24', trend: '7 pending review', color: '#F59E0B' },
  { label: 'Posts Reach', value: '3.2K', trend: 'via Campus+Open Orbit', color: '#0EA5E9' },
];

const UPCOMING_EVENTS = [
  { title: 'LLM Fine-tuning Workshop', date: 'Feb 27', rsvp: 38, capacity: 50, status: 'open' },
  { title: 'Industry Speaker: ML at Scale', date: 'Mar 5', rsvp: 71, capacity: 80, status: 'almost-full' },
  { title: 'Annual DataFest Hackathon', date: 'Mar 20–21', rsvp: 92, capacity: 120, status: 'open' },
];

const PENDING_APPS = [
  { name: 'Anjali Rao', year: '2nd Year · CSE', skills: ['Python', 'ML'], submitted: '2d ago' },
  { name: 'Karan Mehta', year: '3rd Year · ECE', skills: ['Signal Processing', 'MATLAB'], submitted: '3d ago' },
  { name: 'Priya Singh', year: '1st Year · Math', skills: ['Statistics', 'R'], submitted: '4d ago' },
];

const ANNOUNCEMENTS = [
  { text: 'Workshop materials for Feb 27 session uploaded to Drive', time: '1h ago', type: 'event' },
  { text: 'New research position opening in the club — apply by Mar 1', time: '3h ago', type: 'opportunity' },
  { text: 'Monthly report shared with faculty advisor Dr. Patel', time: '1d ago', type: 'admin' },
];

interface PendingApp { name: string; year: string; skills: string[]; submitted: string; }

export default function ClubDashboardPage() {
  const [postOpen, setPostOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postTarget, setPostTarget] = useState<'campus' | 'open' | 'both'>('both');
  const [postSent, setPostSent] = useState(false);
  const [announcements, setAnnouncements] = useState(ANNOUNCEMENTS);
  const [pendingApps, setPendingApps] = useState<PendingApp[]>(PENDING_APPS);

  function handlePost() {
    if (!postTitle.trim()) return;
    setAnnouncements(prev => [{ text: postTitle.trim(), time: 'Just now', type: 'event' }, ...prev]);
    setPostSent(true);
    setTimeout(() => { setPostSent(false); setPostOpen(false); setPostTitle(''); setPostBody(''); }, 1800);
  }

  function resolveApp(name: string) {
    setPendingApps(prev => prev.filter(a => a.name !== name));
  }

  return (
    <AppLayout role="club">
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Data Science Club</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Club dashboard · Spring 2026 · You are President</p>
          </div>
          <div className="flex gap-2">
            <Dialog.Root open={postOpen} onOpenChange={setPostOpen}>
              <Dialog.Trigger asChild>
                <button className="flex items-center gap-1.5 text-xs border border-[#E8E5DF] bg-white rounded-xl px-3 py-2 text-[#6B6860] hover:bg-[#F3F1ED]">
                  <Megaphone size={12} /> Post Update
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
                <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-md p-6 animate-in fade-in slide-in-from-bottom-4">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <Dialog.Title className="text-base font-bold text-[#1A1917]">Post Club Update</Dialog.Title>
                      <Dialog.Description className="text-xs text-[#9B9994] mt-0.5">Share news with your club community</Dialog.Description>
                    </div>
                    <Dialog.Close asChild><button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16}/></button></Dialog.Close>
                  </div>
                  <div className="flex flex-col gap-3 mb-5">
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Title / Headline</label>
                      <input value={postTitle} onChange={e => setPostTitle(e.target.value)} placeholder="e.g. Workshop materials now available" className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"/>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Details (optional)</label>
                      <textarea value={postBody} onChange={e => setPostBody(e.target.value)} rows={3} placeholder="Add more context..." className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none"/>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Post to</label>
                      <div className="flex gap-2">
                        {([['campus', 'Campus Orbit'], ['open', 'Open Orbit'], ['both', 'Both']] as const).map(([val, label]) => (
                          <button key={val} onClick={() => setPostTarget(val)} className={`text-xs font-medium px-3 py-1.5 rounded-xl border transition-colors ${ postTarget === val ? 'border-[#5B4EFF] text-[#5B4EFF] bg-[#EEF2FF]' : 'border-[#E8E5DF] text-[#6B6860]' }`}>{label}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Dialog.Close asChild><button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED]">Cancel</button></Dialog.Close>
                    <button onClick={handlePost} disabled={!postTitle.trim()} className={`flex-1 flex items-center justify-center gap-2 text-xs font-semibold py-2.5 rounded-xl transition-colors ${ postSent ? 'bg-[#22C55E] text-white' : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40' }`}>
                      {postSent ? <><Check size={13}/> Posted!</> : <><Send size={13}/> Post Update</>}
                    </button>
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4]">
              <Plus size={12} /> New Event
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {CLUB_STATS.map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl px-4 py-3">
              <p className="text-[10px] text-[#9B9994]">{s.label}</p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[10px] text-[#9B9994] mt-0.5">{s.trend}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Upcoming events */}
          <div className="col-span-2 flex flex-col gap-5">
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold text-[#1A1917] flex items-center gap-2"><Calendar size={12} className="text-[#5B4EFF]" /> Upcoming Events</p>
                <button className="text-[10px] text-[#5B4EFF] hover:underline">View all</button>
              </div>
              <div className="flex flex-col gap-3">
                {UPCOMING_EVENTS.map(ev => (
                  <div key={ev.title} className="flex items-center gap-3 p-3 rounded-xl bg-[#FAFAF8] border border-[#F3F1ED]">
                    <div className="w-10 h-10 rounded-xl bg-[#5B4EFF]/10 flex flex-col items-center justify-center flex-shrink-0">
                      <span className="text-[9px] font-bold text-[#5B4EFF] leading-none">{ev.date.split(' ')[0]}</span>
                      <span className="text-[8px] text-[#5B4EFF]/70">{ev.date.split(' ')[1]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#1A1917]">{ev.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1 rounded-full bg-[#F3F1ED]">
                          <div className="h-1 rounded-full bg-[#5B4EFF]" style={{ width: `${(ev.rsvp / ev.capacity) * 100}%` }} />
                        </div>
                        <span className="text-[9px] text-[#9B9994] flex-shrink-0">{ev.rsvp}/{ev.capacity}</span>
                        {ev.status === 'almost-full' && <span className="text-[9px] text-[#EF4444] font-medium">Almost full</span>}
                      </div>
                    </div>
                    <button className="text-[10px] font-semibold text-[#5B4EFF] bg-[#5B4EFF]/8 px-2 py-1 rounded-lg">Manage</button>
                  </div>
                ))}
              </div>
            </div>

            {/* Pending applications */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold text-[#1A1917] flex items-center gap-2">
                  <Users size={12} className="text-[#F59E0B]" /> Pending Applications
                  {pendingApps.length > 0 && <span className="text-[9px] bg-[#FEF3C7] text-[#F59E0B] px-1.5 py-0.5 rounded-full font-semibold">{pendingApps.length}</span>}
                </p>
              </div>
              {pendingApps.length === 0 ? (
                <p className="text-[11px] text-[#9B9994] text-center py-3">All applications reviewed ✓</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {pendingApps.map(app => (
                    <div key={app.name} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#FAFAF8] transition-colors">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF]/20 to-[#A855F7]/20 flex items-center justify-center font-bold text-sm text-[#5B4EFF] flex-shrink-0">
                        {app.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#1A1917]">{app.name}</p>
                        <p className="text-[10px] text-[#9B9994]">{app.year}</p>
                        <div className="flex gap-1 mt-1">
                          {app.skills.map(sk => (
                            <span key={sk} className="text-[9px] px-1.5 py-0.5 bg-[#F3F1ED] text-[#6B6860] rounded">{sk}</span>
                          ))}
                        </div>
                      </div>
                      <p className="text-[9px] text-[#9B9994]">{app.submitted}</p>
                      <div className="flex gap-1.5">
                        <button onClick={() => resolveApp(app.name)} className="text-[10px] font-semibold text-white bg-[#22C55E] px-2.5 py-1 rounded-lg hover:bg-[#16A34A] transition-colors">Accept</button>
                        <button onClick={() => resolveApp(app.name)} className="text-[10px] text-[#9B9994] border border-[#E8E5DF] px-2 py-1 rounded-lg hover:bg-[#F3F1ED] transition-colors">Pass</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Announcements + agent */}
          <div className="flex flex-col gap-4">
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-3 flex items-center gap-2"><Bell size={12} className="text-[#9B9994]" /> Recent</p>
              <div className="flex flex-col gap-2.5">
                {announcements.map((a, i) => (
                  <div key={i} className="flex gap-2">
                    <div className="w-1 rounded-full bg-[#5B4EFF]/30 flex-shrink-0 my-0.5" />
                    <div>
                      <p className="text-[11px] text-[#1A1917] leading-snug">{a.text}</p>
                      <p className="text-[9px] text-[#9B9994] mt-0.5">{a.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#5B4EFF]/8 to-[#A855F7]/8 border border-[#5B4EFF]/20 rounded-2xl p-4">
              <p className="text-[10px] font-bold text-[#5B4EFF] mb-1.5 flex items-center gap-1"><Zap size={10} /> Club Agent</p>
              <p className="text-[11px] text-[#4A4845] leading-relaxed">Event attendance is 94%+ this semester — highest in 3 years. Suggest posting to Open Orbit to attract external collaborators for DataFest.</p>
              <button className="mt-2.5 text-[10px] font-semibold text-[#5B4EFF] hover:underline flex items-center gap-1">Post to Open Orbit <ChevronRight size={9} /></button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
