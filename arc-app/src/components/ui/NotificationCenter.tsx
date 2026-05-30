'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Bell, BellDot, CheckCheck, Zap, Clock, Globe, Bot, AlertCircle, Cpu } from 'lucide-react';
import { useSupabaseRealtime } from '@/hooks/useSupabaseRealtime';

interface Notification {
  id: string;
  type: 'agent' | 'deadline' | 'opportunity' | 'social' | 'system';
  agentId?: string;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  timestamp: string;
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  agent:       <Zap size={11} className="text-[#5B4EFF]" />,
  deadline:    <AlertCircle size={11} className="text-[#EF4444]" />,
  opportunity: <Clock size={11} className="text-[#F59E0B]" />,
  social:      <Globe size={11} className="text-[#22C55E]" />,
  system:      <Cpu size={11} className="text-[#9B9994]" />,
};

const TYPE_BG: Record<string, string> = {
  agent:       'bg-[#5B4EFF]/10',
  deadline:    'bg-[#EF4444]/10',
  opportunity: 'bg-[#F59E0B]/10',
  social:      'bg-[#22C55E]/10',
  system:      'bg-[#F3F1ED]',
};

export default function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      const json = await res.json();
      if (json.success) {
        setNotifications(json.data.notifications);
        setUnreadCount(json.data.unreadCount);
      }
    } catch {}
  };

  // Initial load
  useEffect(() => {
    fetchNotifications();
  }, []);

  // Supabase Realtime — new notifications pushed from DB (replaces 30s polling)
  useSupabaseRealtime<Notification & Record<string, unknown>>({
    channel: 'notifications-insert',
    table: 'notifications',
    event: 'INSERT',
    onEvent: (payload) => {
      const n = payload.new as Notification;
      if (n?.id) {
        setNotifications(prev => [n, ...prev]);
        if (!n.read) setUnreadCount(c => c + 1);
      }
    },
  });

  // Realtime — sync read-status updates (e.g. marked read on another device)
  useSupabaseRealtime<Notification & Record<string, unknown>>({
    channel: 'notifications-update',
    table: 'notifications',
    event: 'UPDATE',
    onEvent: (payload) => {
      const updated = payload.new as Notification;
      if (updated?.id) {
        setNotifications(prev =>
          prev.map(n => n.id === updated.id ? { ...n, read: updated.read } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - (updated.read ? 1 : 0)));
      }
    },
  });

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const markAllRead = async () => {
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    setNotifications(n => n.map(x => ({ ...x, read: true })));
    setUnreadCount(0);
  };

  const markRead = async (id: string) => {
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    setNotifications(n => n.map(x => x.id === id ? { ...x, read: true } : x));
    setUnreadCount(c => Math.max(0, c - 1));
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="relative w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/60 transition-colors"
      >
        {unreadCount > 0
          ? <BellDot size={15} className="text-[#5B4EFF]" />
          : <Bell size={15} className="text-[#9B9994]" />}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[8px] font-bold flex items-center justify-center leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="absolute left-full top-0 ml-2 w-72 bg-white border border-[#E8E5DF] rounded-2xl shadow-lg z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#F3F1ED]">
            <div>
              <p className="text-xs font-bold text-[#1A1917]">Notifications</p>
              <p className="text-[10px] text-[#9B9994]">{unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}</p>
            </div>
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="flex items-center gap-1 text-[10px] text-[#5B4EFF] font-medium hover:underline">
                <CheckCheck size={11} /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#F3F1ED]">
            {notifications.length === 0 && (
              <p className="text-xs text-[#9B9994] text-center py-8">No notifications</p>
            )}
            {notifications.map(n => (
              <div
                key={n.id}
                className={`px-4 py-3 transition-colors ${!n.read ? 'bg-[#5B4EFF]/3' : 'hover:bg-[#FAFAF8]'} cursor-pointer`}
                onClick={() => markRead(n.id)}
              >
                <div className="flex items-start gap-2.5">
                  <div className={`w-6 h-6 rounded-lg flex-shrink-0 flex items-center justify-center mt-0.5 ${TYPE_BG[n.type]}`}>
                    {TYPE_ICON[n.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <p className={`text-[11px] leading-snug ${!n.read ? 'font-semibold text-[#1A1917]' : 'font-medium text-[#4A4845]'}`}>{n.title}</p>
                      {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-[#5B4EFF] flex-shrink-0 mt-1" />}
                    </div>
                    <p className="text-[10px] text-[#9B9994] mt-0.5 leading-snug">{n.body}</p>
                    <p className="text-[9px] text-[#D4D0C8] mt-1">{n.timestamp}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="border-t border-[#F3F1ED] px-4 py-2.5">
            <Link href="/settings" onClick={() => setOpen(false)} className="text-[10px] text-[#5B4EFF] hover:underline font-medium">
              Manage notification preferences →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
