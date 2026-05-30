'use client';
import { useState, useEffect } from 'react';
import { Globe, Radio, Users, Zap, BookOpen, Award, ChevronRight, Eye, Edit3, Check, Calendar, MapPin, ExternalLink } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { getSupabaseClient } from '@/lib/supabase';

/** True when Supabase env vars are present and real. */
function isSupabaseReady(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return !!url && !url.includes('your-project');
}

const BROADCAST_REGIONS = [
  { id: 'global', label: 'Global', icon: '🌐', count: '2.4M+', active: true },
  { id: 'india', label: 'India', icon: '🇮🇳', count: '180K', active: true },
  { id: 'us', label: 'United States', icon: '🇺🇸', count: '890K', active: false },
  { id: 'europe', label: 'Europe', icon: '🇪🇺', count: '460K', active: false },
  { id: 'asia', label: 'Asia Pacific', icon: '🌏', count: '310K', active: false },
];

const PROFILE_VISIBILITY = [
  { section: 'Academic record & GPA', visible: true },
  { section: 'Research papers & projects', visible: true },
  { section: 'Cognitive fingerprint', visible: true },
  { section: 'Club memberships', visible: false },
  { section: 'Contact details', visible: false },
  { section: 'Full name', visible: true },
];

// Stats derived from real data — shown only when signals exist
const buildBroadcastStats = (signalCount: number) => [
  { label: 'Signals Received', value: String(signalCount), trend: 'from Supabase', color: '#22C55E' },
];

export default function OpenOrbitPage() {
  const [broadcasting, setBroadcasting] = useState(true);
  const [signals, setSignals] = useState<{ id: string; org: string; type: string; message: string; emoji: string; time: string; match: number; }[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [signalsLoading, setSignalsLoading] = useState(true);
  const [visibility, setVisibility] = useState(
    Object.fromEntries(PROFILE_VISIBILITY.map(p => [p.section, p.visible]))
  );
  const [regions, setRegions] = useState(
    Object.fromEntries(BROADCAST_REGIONS.map(r => [r.id, r.active]))
  );

  // Load initial signals from Supabase
  useEffect(() => {
    if (!isSupabaseReady()) { setSignalsLoading(false); return; }
    const supabase = getSupabaseClient();
    Promise.resolve(
      supabase
        .from('orbit_signals')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20)
    ).then(({ data }) => {
        if (data) {
          const mapped = (data as any[]).map((row) => ({
            id: row.id,
            org: row.org,
            type: row.type,
            message: row.message,
            emoji: row.emoji ?? '📡',
            time: new Date(row.created_at).toLocaleDateString(),
            match: row.match ?? 0,
          }));
          setSignals(mapped);
          setLiveCount(mapped.length);
        }
        setSignalsLoading(false);
      })
      .catch(() => setSignalsLoading(false));
  }, []);

  // ── Supabase Realtime: live orbit signals ──────────────────────────────
  useEffect(() => {
    if (!isSupabaseReady()) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('orbit-signals-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orbit_signals' },
        (payload) => {
          const row = payload.new as {
            id: string; org: string; type: string; message: string;
            emoji?: string; match: number; created_at: string;
          };
          const signal = {
            id: row.id,
            org: row.org,
            type: row.type,
            message: row.message,
            emoji: row.emoji ?? '📡',
            time: 'just now',
            match: row.match,
          };
          setSignals(prev => [signal, ...prev]);
          setLiveCount(c => c + 1);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8E5DF] bg-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-[#1A1917] flex items-center gap-2">
                <Globe size={18} className="text-[#5B4EFF]" /> Open Orbit
              </h1>
              <p className="text-xs text-[#9B9994] mt-0.5">Broadcast your profile to orgs, labs, and founders beyond your campus</p>
            </div>
            <button
              onClick={() => setBroadcasting(b => !b)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all ${broadcasting ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#F3F1ED] text-[#6B6860]'}`}
            >
              <Radio size={13} className={broadcasting ? 'animate-pulse' : ''} />
              {broadcasting ? 'Broadcasting Live' : 'Start Broadcasting'}
            </button>
          </div>

          {/* Stats row — only when data exists */}
          {signals.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
              {buildBroadcastStats(liveCount).map(s => (
                <div key={s.label} className="bg-[#FAFAF8] border border-[#E8E5DF] rounded-xl px-3 py-2.5">
                  <p className="text-[10px] text-[#9B9994]">{s.label}</p>
                  <p className="text-lg font-bold mt-0.5" style={{ color: s.color }}>{s.value}</p>
                  <p className="text-[10px] text-[#9B9994]">{s.trend}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 px-6 py-5">
          {/* Left: Broadcast settings */}
          <div className="flex flex-col gap-4">
            {/* Region selector */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-3 flex items-center gap-2">
                <MapPin size={12} className="text-[#5B4EFF]" /> Broadcast Regions
              </p>
              <div className="flex flex-col gap-2">
                {BROADCAST_REGIONS.map(r => (
                  <button
                    key={r.id}
                    onClick={() => setRegions(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-left ${regions[r.id] ? 'border-[#5B4EFF]/30 bg-[#5B4EFF]/5' : 'border-[#E8E5DF] hover:bg-[#F3F1ED]'}`}
                  >
                    <span className="text-base">{r.icon}</span>
                    <div className="flex-1">
                      <p className="text-xs font-medium text-[#1A1917]">{r.label}</p>
                      <p className="text-[9px] text-[#9B9994]">{r.count} profiles</p>
                    </div>
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${regions[r.id] ? 'bg-[#5B4EFF] border-[#5B4EFF]' : 'border-[#D4D0C8]'}`}>
                      {regions[r.id] && <Check size={8} className="text-white" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Visibility controls */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-3 flex items-center gap-2">
                <Eye size={12} className="text-[#5B4EFF]" /> Profile Visibility
              </p>
              <div className="flex flex-col gap-2">
                {PROFILE_VISIBILITY.map(item => (
                  <div key={item.section} className="flex items-center justify-between">
                    <p className="text-[11px] text-[#4A4845]">{item.section}</p>
                    <button
                      onClick={() => setVisibility(v => ({ ...v, [item.section]: !v[item.section] }))}
                      className={`w-8 h-4 rounded-full transition-colors relative ${visibility[item.section] ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`}
                    >
                      <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${visibility[item.section] ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Center: Incoming signals */}
          <div className="col-span-2 flex flex-col gap-4">
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-bold text-[#1A1917] mb-3 flex items-center gap-2">
                <Zap size={12} className="text-[#F59E0B]" /> Incoming Signals
                <span className="ml-1 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                  <span className="text-[9px] text-[#22C55E] font-semibold">LIVE</span>
                </span>
                <span className="ml-auto text-[10px] text-[#9B9994] font-normal">{liveCount} this week</span>
              </p>
              <div className="flex flex-col gap-3">
                {signalsLoading ? (
                  <p className="text-xs text-[#9B9994] text-center py-4">Loading signals...</p>
                ) : signals.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-sm font-medium text-[#6B6860]">No signals yet</p>
                    <p className="text-[11px] text-[#9B9994] mt-1">Start broadcasting to receive signals from orgs and labs.</p>
                  </div>
                ) : (
                  signals.map(sig => (
                    <div key={sig.id} className="flex items-start gap-3 p-3 rounded-xl bg-[#FAFAF8] border border-[#F3F1ED] hover:border-[#5B4EFF]/20 transition-colors">
                      <div className="w-9 h-9 rounded-xl bg-[#F3F1ED] flex items-center justify-center text-lg flex-shrink-0">{sig.emoji}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs font-semibold text-[#1A1917]">{sig.org}</p>
                            <p className="text-[10px] text-[#9B9994]">{sig.type} · {sig.time}</p>
                          </div>
                          <span className="text-[10px] font-bold text-[#22C55E] flex-shrink-0 ml-2">{sig.match}%</span>
                        </div>
                        <p className="text-[11px] text-[#4A4845] mt-1 leading-snug">{sig.message}</p>
                      </div>
                      <button className="flex items-center gap-1 text-[10px] font-semibold text-[#5B4EFF] bg-[#5B4EFF]/8 px-2.5 py-1 rounded-lg hover:bg-[#5B4EFF]/15 transition-colors flex-shrink-0">
                        Respond <ChevronRight size={9} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Agent broadcast note */}
            <div className="bg-gradient-to-br from-[#5B4EFF]/8 to-[#A855F7]/8 border border-[#5B4EFF]/20 rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#5B4EFF]/15 flex items-center justify-center text-base flex-shrink-0">🔭</div>
                <div>
                  <p className="text-xs font-bold text-[#1A1917]">Opportunity Agent — Active</p>
                  <p className="text-[11px] text-[#4A4845] mt-1 leading-relaxed">
                    Currently monitoring 47 open research positions, 12 fellowship deadlines, and 8 accelerator programs that match your cognitive + skills profile. Your profile was broadcast to 3 new orgs this week via Open Orbit.
                  </p>
                  <div className="flex gap-2 mt-2.5">
                    <button className="text-[10px] font-semibold text-[#5B4EFF] bg-white border border-[#5B4EFF]/20 px-3 py-1.5 rounded-lg hover:bg-[#5B4EFF]/5">View watchlist</button>
                    <button className="text-[10px] font-semibold text-[#6B6860] bg-white border border-[#E8E5DF] px-3 py-1.5 rounded-lg hover:bg-[#F3F1ED]">Configure agent</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
