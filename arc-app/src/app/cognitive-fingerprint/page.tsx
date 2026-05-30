'use client';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { COGNITIVE_DIMENSIONS, AGENTS } from '@/lib/data';
import { useUser } from '@/hooks/useUser';
import { getSupabaseClient } from '@/lib/supabase';

const VALUES_TAGS = [
  'Systems Thinking', 'Social Impact', 'Precision', 'Autonomy',
  'Intellectual Curiosity', 'Long-Term Vision', 'Evidence-Based', 'Collaborative Innovation',
];

type DimData = { subject: string; value: number; fullMark: number };

const DEFAULT_RADAR: DimData[] = COGNITIVE_DIMENSIONS.map(d => ({
  subject: d.name.split(' ')[0],
  value: d.value,
  fullMark: 100,
}));

function DimensionScale({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-[#5B4EFF] transition-all"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="text-[10px] font-bold text-[#5B4EFF]">{value}</span>
    </div>
  );
}

export default function CognitiveFingerprintPage() {
  const { name, institution, id: userId } = useUser();
  const [radarData, setRadarData] = useState<DimData[]>(DEFAULT_RADAR);
  const [lastUpdated, setLastUpdated] = useState('2 hours ago');

  // ── Supabase Realtime: live fingerprint updates ───────────────────────────
  useEffect(() => {
    const supabase = getSupabaseClient();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
    if (!url || url.includes('your-project') || !userId) return;

    const channel = supabase
      .channel(`fingerprint-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'analytics_snapshots',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const snap = payload.new as Record<string, unknown>;
          if (!snap) return;
          // Map snapshot cognitive_* fields to radar
          const mapping: Record<string, string> = {
            depth: 'Analytical',
            pacing: 'Pacing',
            retention: 'Memory',
            collaboration: 'Collaboration',
            motivation: 'Motivation',
            structure: 'Structure',
          };
          setRadarData(prev =>
            prev.map(d => {
              const key = Object.entries(mapping).find(([, label]) => d.subject === label)?.[0];
              if (key && typeof snap[`cognitive_${key}`] === 'number') {
                return { ...d, value: Math.round((snap[`cognitive_${key}`] as number) * 100) };
              }
              return d;
            })
          );
          setLastUpdated('just now');
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  return (
    <AppLayout>
      <div className="p-6 max-w-[1200px]">
        {/* Top section */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Cognitive Fingerprint</h1>
            <p className="text-sm text-[#9B9994] mt-0.5">
              {name || 'Your Profile'}{institution ? ` · ${institution}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#6B6860]">Fingerprint built from <strong>128</strong> days of behavioral data</p>
            <p className="text-[10px] text-[#9B9994] mt-0.5 flex items-center justify-end gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse inline-block" />
              Last updated: {lastUpdated}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 mb-6">
          {/* Radar chart */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-5 flex flex-col items-center">
            <h3 className="font-semibold text-sm text-[#1A1917] mb-1">Your Cognitive Profile</h3>
            <p className="text-[11px] text-[#9B9994] mb-4 text-center">Built from academic behavior, session data, and assignments</p>
            <ResponsiveContainer width="100%" height={260}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#F0EEE9" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#6B6860' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  name="Your Profile"
                  dataKey="value"
                  stroke="#5B4EFF"
                  fill="#5B4EFF"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E8E5DF' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Dimension cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COGNITIVE_DIMENSIONS.map((dim) => (
              <div key={dim.name} className="bg-white rounded-xl border border-[#E8E5DF] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-lg">{dim.icon}</span>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-[#1A1917]">{dim.name}</p>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="text-[9px] text-[#9B9994]">{dim.leftLabel}</span>
                      <span className="text-[9px] text-[#9B9994]">{dim.rightLabel}</span>
                    </div>
                  </div>
                </div>
                <DimensionScale value={dim.value} />
                <p className="text-[10px] text-[#6B6860] mt-2 leading-relaxed">{dim.description}</p>
                <div className="mt-2 pt-2 border-t border-[#F0EEE9]">
                  <p className="text-[10px] text-[#5B4EFF]">↳ {dim.agentUsage}</p>
                </div>
                <p className="text-[9px] text-[#D4D0C8] mt-1">Built from {dim.dataPoints} data points</p>
              </div>
            ))}
          </div>
        </div>

        {/* Values profile */}
        <div className="bg-white rounded-xl border border-[#E8E5DF] p-5 mb-4">
          <h3 className="font-semibold text-sm text-[#1A1917] mb-1">Your Values Profile</h3>
          <p className="text-[11px] text-[#9B9994] mb-3">Built from analysis of 23 written assignments and 156 ARC GRID interactions</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {VALUES_TAGS.map(tag => (
              <span key={tag} className="text-xs bg-[#EEF0FF] text-[#5B4EFF] font-medium rounded-full px-3 py-1">
                {tag}
              </span>
            ))}
          </div>
          <p className="text-sm text-[#6B6860] leading-relaxed max-w-2xl">
            You approach problems as a systems thinker — you instinctively seek to understand the architecture before moving to implementation. Your written work reveals a deep commitment to social impact as a metric for success, paired with a high tolerance for ambiguity and an evidence-first reasoning style. You are most effective when working with clear long-term purpose but with tactical autonomy to determine the path.
          </p>
        </div>

        {/* How agents use fingerprint */}
        <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
          <h3 className="font-semibold text-sm text-[#1A1917] mb-4">How Agents Are Using Your Fingerprint</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AGENTS.slice(0, 6).map((agent) => (
              <div key={agent.id} className="flex items-start gap-3 rounded-lg p-3 bg-[#FAFAF8] border border-[#F0EEE9]">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0" style={{ backgroundColor: agent.bgColor }}>
                  {agent.emoji}
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: agent.color }}>{agent.name}</p>
                  <p className="text-[10px] text-[#6B6860] mt-0.5 leading-relaxed">
                    {agent.id === 'study' && 'Delivers concept maps before detail breakdowns. Prioritizes visual diagrams and system overviews.'}
                    {agent.id === 'exam' && 'Schedules peak-window mock exams (8–11 AM). Adds procedural drill tasks during exam prep.'}
                    {agent.id === 'wellness' && 'Respects your autonomy — only intervenes when risk exceeds 70%. Avoids micro-managing focus patterns.'}
                    {agent.id === 'opportunity' && 'Filters for research-oriented, systems-level opportunities that match your social-impact values.'}
                    {agent.id === 'goal' && 'Structures milestones as system-level targets. Provides full-trajectory view before step-by-step tasks.'}
                    {agent.id === 'skill' && 'Prioritizes skills that unlock systems-level understanding (architecture, ML theory) over surface-level tools.'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
