'use client';
import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Bell, Check, CheckCheck, Trash2, Filter, Sparkles } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';
import { getSupabaseClient } from '@/lib/supabase';
import { SkeletonCard } from '@/components/ui/Skeleton';

type NotifType = 'agent' | 'wellness' | 'system' | 'opportunity' | 'social';

type Notification = {
  id: string;
  title: string;
  body: string;
  type: NotifType;
  read: boolean;
  created_at: string;
};

const TYPE_META: Record<NotifType, { emoji: string; color: string; bg: string }> = {
  agent:       { emoji: '🤖', color: 'text-[#5B4EFF]', bg: 'bg-[#EEF2FF]' },
  wellness:    { emoji: '🧘', color: 'text-[#22C55E]', bg: 'bg-[#F0FDF4]' },
  system:      { emoji: '⚙️', color: 'text-[#6B6860]', bg: 'bg-[#F8F7F4]' },
  opportunity: { emoji: '💡', color: 'text-[#F59E0B]', bg: 'bg-[#FFFBEB]' },
  social:      { emoji: '👥', color: 'text-[#EC4899]', bg: 'bg-[#FDF2F8]' },
};

const MOCK_NOTIFS: Notification[] = [
  { id: '1', title: 'Study Agent — Plan Generated', body: 'Your study plan for Physics (Chapter 12–14) has been updated for this week. 4 sessions scheduled.', type: 'agent', read: false, created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: '2', title: '🧘 Wellness Override — Rest Block Added', body: 'Wellness Agent inserted a 30-minute rest block at 15:00 today. Your cognitive load was at 78%.', type: 'wellness', read: false, created_at: new Date(Date.now() - 7200000).toISOString() },
  { id: '3', title: 'New Opportunity Match', body: 'DeepMind Research Internship matches your profile at 96%. Application deadline: Aug 1.', type: 'opportunity', read: false, created_at: new Date(Date.now() - 86400000).toISOString() },
  { id: '4', title: 'Aisha Kapoor sent you a message', body: 'Hi! Looking forward to our session on Thursday. Should we cover PM frameworks or case studies first?', type: 'social', read: true, created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
  { id: '5', title: 'Exam Agent — Risk Alert', body: 'Chemistry exam in 6 days. Based on your current prep pace, you might not cover all topics. Recommend adding 2 sessions.', type: 'agent', read: true, created_at: new Date(Date.now() - 3 * 86400000).toISOString() },
  { id: '6', title: 'Verification Submitted', body: 'Your institution verification request is under review. Expected response within 48 hours.', type: 'system', read: true, created_at: new Date(Date.now() - 5 * 86400000).toISOString() },
  { id: '7', title: 'Skill Gap Report Ready', body: 'Skill Agent identified 3 new gaps: MLflow, Kubernetes, System Design. Recommended learning paths added to your planner.', type: 'agent', read: true, created_at: new Date(Date.now() - 7 * 86400000).toISOString() },
];

function timeSince(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return format(new Date(iso), 'MMM d');
}

export default function NotificationsPage() {
  const { role } = useUser();
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | NotifType>('all');

  useEffect(() => {
    fetch('/api/notifications')
      .then(r => r.json())
      .then(res => {
        const data = res?.data?.notifications ?? res?.data ?? [];
        setNotifs((Array.isArray(data) && data.length > 0) ? data : MOCK_NOTIFS);
      })
      .catch(() => setNotifs(MOCK_NOTIFS))
      .finally(() => setLoading(false));
  }, []);

  // Supabase Realtime — live notifications
  useEffect(() => {
    const isReady = !!(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace('your-project', '');
    if (!isReady) return;

    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('notifications-page')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
        setNotifs(prev => [payload.new as Notification, ...prev]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const markRead = async (id: string) => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    await fetch(`/api/notifications/${id}`, { method: 'PATCH' }).catch(() => {});
  };

  const deleteNotif = async (id: string) => {
    setNotifs(prev => prev.filter(n => n.id !== id));
    await fetch(`/api/notifications/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const markAllRead = async () => {
    setNotifs(prev => prev.map(n => ({ ...n, read: true })));
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ markAll: true }) }).catch(() => {});
  };

  const filtered = notifs.filter(n => {
    if (filter === 'unread') return !n.read;
    if (filter !== 'all') return n.type === filter;
    return true;
  });

  const unreadCount = notifs.filter(n => !n.read).length;

  return (
    <AppLayout role={role}>
      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">Notifications</h1>
            {unreadCount > 0 && (
              <p className="text-sm text-[#9B9994] mt-1">{unreadCount} unread</p>
            )}
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllRead}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#5B4EFF] hover:underline">
              <CheckCheck size={13} /> Mark all read
            </button>
          )}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {(['all', 'unread', 'agent', 'wellness', 'opportunity', 'social', 'system'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex-shrink-0 capitalize transition-colors ${filter === f ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860] hover:bg-[#E8E5DF]'}`}>
              {f === 'all' ? `All (${notifs.length})` : f === 'unread' ? `Unread (${unreadCount})` : f}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3, 4].map(i => <SkeletonCard key={i} rows={2} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <Bell size={32} className="mx-auto mb-3 text-[#D4D0C8]" />
            <p className="text-sm text-[#9B9994]">No {filter !== 'all' ? filter : ''} notifications</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map(n => {
              const meta = TYPE_META[n.type] ?? TYPE_META.system;
              return (
                <div key={n.id}
                  className={`group flex gap-4 p-4 rounded-2xl border transition-all ${n.read ? 'bg-white border-[#E8E5DF]' : 'bg-white border-[#5B4EFF]/20 shadow-sm'}`}>
                  {/* Icon */}
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base ${meta.bg}`}>
                    {meta.emoji}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0" onClick={() => markRead(n.id)}>
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm font-semibold leading-snug ${n.read ? 'text-[#4A4845]' : 'text-[#1A1917]'}`}>
                        {n.title}
                        {!n.read && <span className="inline-block ml-2 w-1.5 h-1.5 rounded-full bg-[#5B4EFF] translate-y-[-1px]" />}
                      </p>
                      <span className="text-[10px] text-[#9B9994] flex-shrink-0 mt-0.5">{timeSince(n.created_at)}</span>
                    </div>
                    <p className="text-xs text-[#9B9994] mt-1 leading-relaxed line-clamp-2">{n.body}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    {!n.read && (
                      <button onClick={() => markRead(n.id)} title="Mark read"
                        className="p-1.5 rounded-lg hover:bg-[#EEF2FF] text-[#5B4EFF]">
                        <Check size={13} />
                      </button>
                    )}
                    <button onClick={() => deleteNotif(n.id)} title="Delete"
                      className="p-1.5 rounded-lg hover:bg-[#FEE2E2] text-[#EF4444]">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
