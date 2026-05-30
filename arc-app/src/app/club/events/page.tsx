'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Calendar, Users, Plus, Clock, MapPin, Check, X, Zap } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

const EVENTS_INIT = [
  { id: 'e1', title: 'LLM Fine-tuning Workshop', date: 'Feb 27, 2026', time: '4:00 PM', venue: 'CS Seminar Hall', rsvp: 38, capacity: 50, status: 'upcoming', type: 'workshop', desc: 'Hands-on session: fine-tuning Llama-2 with LoRA on domain-specific data. Bring your laptop.' },
  { id: 'e2', title: 'Industry Speaker: ML at Scale', date: 'Mar 5, 2026', time: '6:00 PM', venue: 'Auditorium A', rsvp: 71, capacity: 80, status: 'upcoming', type: 'talk', desc: 'Guest: Priya Nair, ML Engineering Lead at Google DeepMind. Topic: scaling ML systems in production.' },
  { id: 'e3', title: 'Annual DataFest Hackathon', date: 'Mar 20–21, 2026', time: 'All day', venue: 'Innovation Hub', rsvp: 92, capacity: 120, status: 'upcoming', type: 'hackathon', desc: '24-hour hackathon. Themes: climate tech, edu-tech, healthcare AI. ₹1L in prizes.' },
  { id: 'e4', title: 'Python for Beginners Bootcamp', date: 'Feb 10, 2026', time: '2:00 PM', venue: 'Lab 3', rsvp: 45, capacity: 45, status: 'past', type: 'workshop', desc: 'Introductory Python session. Attendance: 45/45.' },
];

const TYPE_COLOR: Record<string, { color: string; bg: string }> = {
  workshop: { color: '#5B4EFF', bg: '#EEF2FF' },
  talk:     { color: '#0EA5E9', bg: '#E0F2FE' },
  hackathon:{ color: '#F59E0B', bg: '#FEF3C7' },
  meetup:   { color: '#22C55E', bg: '#F0FDF4' },
};

const EVENT_TYPES = ['workshop', 'talk', 'hackathon', 'meetup'] as const;

type EventType = typeof EVENT_TYPES[number];

interface ClubEvent {
  id: string; title: string; date: string; time: string; venue: string;
  rsvp: number; capacity: number; status: string; type: string; desc: string;
}

export default function ClubEventsPage() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [events, setEvents] = useState<ClubEvent[]>(EVENTS_INIT);
  const [createOpen, setCreateOpen] = useState(false);

  // Form state
  const [title, setTitle]     = useState('');
  const [type, setType]       = useState<EventType>('workshop');
  const [date, setDate]       = useState('');
  const [time, setTime]       = useState('');
  const [venue, setVenue]     = useState('');
  const [capacity, setCap]    = useState('');
  const [desc, setDesc]       = useState('');

  function resetForm() {
    setTitle(''); setType('workshop'); setDate(''); setTime(''); setVenue(''); setCap(''); setDesc('');
  }

  function handleCreate() {
    if (!title.trim() || !date) return;
    const newEvent: ClubEvent = {
      id: `e${Date.now()}`,
      title: title.trim(),
      date: new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      time: time || 'TBD',
      venue: venue || 'TBD',
      rsvp: 0,
      capacity: parseInt(capacity) || 50,
      status: 'upcoming',
      type,
      desc: desc.trim(),
    };
    setEvents(prev => [newEvent, ...prev]);
    resetForm();
    setCreateOpen(false);
  }

  const shown = events.filter(e => e.status === tab);

  return (
    <AppLayout role="club">
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Club Events</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">{events.filter(e => e.status === 'upcoming').length} upcoming · {events.filter(e => e.status === 'past').length} past</p>
          </div>
          <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
            <Dialog.Trigger asChild>
              <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors">
                <Plus size={12} /> Create Event
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
              <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 animate-in fade-in slide-in-from-bottom-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <Dialog.Title className="text-base font-bold text-[#1A1917]">Create New Event</Dialog.Title>
                    <Dialog.Description className="text-xs text-[#9B9994] mt-0.5">Add an upcoming club event</Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16} /></button>
                  </Dialog.Close>
                </div>

                {/* Agent pre-fill banner */}
                <div className="flex items-start gap-2 bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 mb-4">
                  <Zap size={11} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-[#4A4845] leading-relaxed">
                    <strong>Event Agent:</strong> High student interest detected in MLOps and model deployment topics. Consider a workshop on "Building Production ML Pipelines".
                  </p>
                </div>

                {/* Title */}
                <div className="mb-3">
                  <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Event Title *</label>
                  <input
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. MLOps Bootcamp"
                    className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
                  />
                </div>

                {/* Type */}
                <div className="mb-3">
                  <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Event Type</label>
                  <div className="flex gap-2 flex-wrap">
                    {EVENT_TYPES.map(t => {
                      const cfg = TYPE_COLOR[t];
                      return (
                        <button
                          key={t}
                          onClick={() => setType(t)}
                          style={type === t ? { color: cfg.color, backgroundColor: cfg.bg, borderColor: cfg.color } : {}}
                          className={`text-xs font-semibold capitalize px-3 py-1.5 rounded-xl border transition-all ${type === t ? 'border' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40'}`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date + Time */}
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Date *</label>
                    <input
                      type="date"
                      value={date}
                      onChange={e => setDate(e.target.value)}
                      className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Time</label>
                    <input
                      type="time"
                      value={time}
                      onChange={e => setTime(e.target.value)}
                      className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50"
                    />
                  </div>
                </div>

                {/* Venue + Capacity */}
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Venue</label>
                    <input
                      value={venue}
                      onChange={e => setVenue(e.target.value)}
                      placeholder="e.g. CS Seminar Hall"
                      className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Capacity</label>
                    <input
                      type="number"
                      value={capacity}
                      onChange={e => setCap(e.target.value)}
                      placeholder="50"
                      min="1"
                      className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
                    />
                  </div>
                </div>

                {/* Description */}
                <div className="mb-5">
                  <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Description</label>
                  <textarea
                    value={desc}
                    onChange={e => setDesc(e.target.value)}
                    rows={3}
                    placeholder="Describe the event..."
                    className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none"
                  />
                </div>

                <div className="flex gap-2">
                  <Dialog.Close asChild>
                    <button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED] transition-colors">Cancel</button>
                  </Dialog.Close>
                  <button
                    onClick={handleCreate}
                    disabled={!title.trim() || !date}
                    className="flex-1 flex items-center justify-center gap-2 text-xs font-semibold bg-[#5B4EFF] text-white py-2.5 rounded-xl hover:bg-[#4840D4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Check size={13} /> Create Event
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>

        {/* Tab toggle */}
        <div className="flex gap-1 bg-[#F3F1ED] p-1 rounded-xl mb-5 w-fit">
          {(['upcoming', 'past'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`text-xs font-semibold px-4 py-1.5 rounded-lg capitalize transition-all ${tab === t ? 'bg-white text-[#1A1917] shadow-sm' : 'text-[#9B9994]'}`}>{t}</button>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          {shown.map(event => {
            const cfg = TYPE_COLOR[event.type] || TYPE_COLOR.meetup;
            const fillPct = (event.rsvp / event.capacity) * 100;
            return (
              <div key={event.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: cfg.color, backgroundColor: cfg.bg }}>{event.type}</span>
                      {event.status === 'past' && <span className="text-[10px] text-[#9B9994] bg-[#F3F1ED] px-2 py-0.5 rounded-full">Past event</span>}
                    </div>
                    <p className="text-sm font-bold text-[#1A1917]">{event.title}</p>
                    <p className="text-[12px] text-[#4A4845] mt-1.5 leading-relaxed">{event.desc}</p>
                  </div>
                  {event.status === 'upcoming' && (
                    <button className="flex-shrink-0 text-[10px] font-semibold text-[#5B4EFF] bg-[#5B4EFF]/8 border border-[#5B4EFF]/20 px-3 py-1.5 rounded-lg hover:bg-[#5B4EFF]/15">Manage</button>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-3 text-[11px] text-[#9B9994]">
                  <span className="flex items-center gap-1"><Calendar size={10} /> {event.date}</span>
                  <span className="flex items-center gap-1"><Clock size={10} /> {event.time}</span>
                  <span className="flex items-center gap-1"><MapPin size={10} /> {event.venue}</span>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <div className="flex-1 h-1.5 rounded-full bg-[#F3F1ED]">
                    <div className="h-1.5 rounded-full" style={{ width: `${fillPct}%`, backgroundColor: fillPct >= 90 ? '#EF4444' : fillPct >= 70 ? '#F59E0B' : '#22C55E' }} />
                  </div>
                  <span className="text-[10px] font-semibold text-[#4A4845] flex-shrink-0">{event.rsvp}/{event.capacity} RSVP</span>
                  {fillPct >= 90 && <span className="text-[9px] text-[#EF4444] font-medium">Almost full</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
