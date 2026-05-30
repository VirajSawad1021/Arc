'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowRight, TrendingUp, TrendingDown, Clock, CheckCircle2 } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';
import AgentBadge from '@/components/ui/AgentBadge';
import { useAgents } from '@/hooks/useAgents';
import { useWellness } from '@/hooks/useWellness';
import { useAgentLogs } from '@/hooks/useSupabaseRealtime';
import { getAgentInfo, minutesToDuration, daysUntil } from '@/lib/utils';
import type { PlannerTask, AgentActivity, Opportunity } from '@/types';

function WellnessBar({ level }: { level: string }) {
  const map = { low: { w: 25, color: '#22C55E' }, moderate: { w: 50, color: '#F59E0B' }, high: { w: 75, color: '#F97316' }, critical: { w: 95, color: '#EF4444' } } as const;
  const val = map[level as keyof typeof map] ?? map.moderate;
  return (
    <div className="h-2 bg-[#F0EEE9] rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${val.w}%`, backgroundColor: val.color }} />
    </div>
  );
}

export default function DashboardPage() {
  const { name } = useUser();
  const today = new Date().toISOString().slice(0, 10);
  const liveWellness = useWellness();
  const { activeCount: activeAgentCount } = useAgents();
  const [todayTasks, setTodayTasks] = useState<PlannerTask[]>([]);
  const [activities, setActivities] = useState<AgentActivity[]>([]);
  const [deadlines, setDeadlines] = useState<{id:string;title:string;subject:string;daysLeft:number;color:string}[]>([]);
  const [goalProgress, setGoalProgress] = useState<{title:string;overall:number;milestones:{title:string;done:boolean;progress?:number}[]}|null>(null);
  const [topOpportunity, setTopOpportunity] = useState<Opportunity|null>(null);

  // Derive wellness status from live wellness hook
  const wellness = useMemo(() => {
    const pct = liveWellness.burnoutPct;
    const load = pct >= 85 ? 'critical' : pct >= 60 ? 'high' : pct >= 35 ? 'moderate' : 'low';
    const defaultMsg =
      load === 'low'      ? 'Your wellness looks great! Keep up the balanced routine.' :
      load === 'moderate' ? 'Moderate cognitive load detected. Take short breaks between sessions.' :
      load === 'high'     ? 'High load detected — your agents have added recovery blocks to your plan.' :
                            'Critical burnout risk! Please rest now. New task scheduling is paused.';
    return {
      cognitiveLoad: load as 'low' | 'moderate' | 'high' | 'critical',
      message: liveWellness.advice || defaultMsg,
    };
  }, [liveWellness]);
  const [subjects, setSubjects] = useState<string[]>([]);

  // Live agent activity — stream from Supabase Realtime
  useAgentLogs((log) => {
    setActivities(prev => [
      { id: log.id, agent: log.agent as any, action: log.action, timestamp: log.timestamp },
      ...prev.slice(0, 19),
    ]);
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem('arc_profile');
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p.subjects) && p.subjects.length) setSubjects(p.subjects);
      }
    } catch {}
  }, []);

  // ── Dynamic stat cards ─────────────────────────────────────────────────
  const statCards = useMemo(() => {
    const wellnessScore = liveWellness.loading
      ? 72
      : Math.max(0, 100 - liveWellness.burnoutPct);
    const prevWellness = 72;
    const wellnessDelta = wellnessScore - prevWellness;

    return [
      { label: 'Active Tasks',       value: todayTasks.filter(t => !t.completed && !t.isRestBlock).length, trend: 'up',   trendVal: '',           color: '#5B4EFF' },
      { label: 'Upcoming Deadlines', value: deadlines.length,                                                  trend: 'flat', trendVal: '',           color: '#EF4444' },
      { label: 'Opportunities Found',value: 12,                                                                 trend: 'up',   trendVal: '+3',         color: '#F59E0B' },
      { label: 'Wellness Score',     value: wellnessScore,                                                      trend: wellnessDelta >= 0 ? 'up' : 'down', trendVal: wellnessDelta !== 0 ? `${wellnessDelta > 0 ? '+' : ''}${wellnessDelta}` : '', color: '#22C55E' },
    ];
  }, [todayTasks, deadlines, liveWellness]);

  useEffect(() => {
    // Seed activities from recent notifications
    fetch('/api/notifications?limit=20')
      .then(r => r.json())
      .then(res => {
        if (res?.data?.notifications?.length) {
          const mapped = res.data.notifications
            .filter((n: any) => n.agentId)
            .slice(0, 10)
            .map((n: any) => ({
              id: n.id,
              agent: n.agentId as any,
              action: n.body,
              timestamp: n.timestamp,
            }));
          if (mapped.length) setActivities(mapped);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('/api/tasks').then(r => r.json()),
      fetch('/api/opportunities').then(r => r.json()),
    ]).then(([tasksRes, oppsRes]) => {
      if (tasksRes?.data) setTodayTasks(
        (tasksRes.data as PlannerTask[]).filter(t => t.date === today).slice(0, 5)
      );
      if (oppsRes?.data?.[0]) setTopOpportunity(oppsRes.data[0]);
      // Derive deadlines from non-completed future tasks
      if (tasksRes?.data) {
        const COLORS = ['#EF4444','#F59E0B','#6366F1','#3B82F6','#8B5CF6','#22C55E'];
        const derived = (tasksRes.data as PlannerTask[])
          .filter(t => !t.completed && t.date > today)
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 5)
          .map((t, i) => ({
            id: t.id,
            title: t.title,
            subject: t.subject ?? t.agent,
            daysLeft: Math.max(1, Math.ceil((new Date(t.date).getTime() - Date.now()) / 86400000)),
            color: COLORS[i % COLORS.length],
          }));
        setDeadlines(derived);
      }
      // agents are managed by useAgents hook — no manual fetch needed here
    }).catch(() => {});
  }, []);

  return (
    <AppLayout>
      <div className="p-6 max-w-[1400px]">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">
              Good morning{name ? `, ${name.split(' ')[0]}` : ''} 👋
            </h1>
            <p className="text-sm text-[#9B9994] mt-0.5">
              {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#22C55E] bg-[#F0FDF4] border border-[#22C55E]/20 rounded-full px-3 py-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
            {activeAgentCount} agent{activeAgentCount !== 1 ? 's' : ''} running
          </div>
        </div>

        {/* Stat pills */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {statCards.map((s) => (
            <div key={s.label} className="bg-white rounded-xl border border-[#E8E5DF] px-4 py-3 shadow-sm">
              <p className="text-[11px] font-medium text-[#9B9994] uppercase tracking-wide mb-1">{s.label}</p>
              <div className="flex items-end gap-2">
                <span className="text-2xl font-bold text-[#1A1917]">{s.value}</span>
                {s.trendVal && (
                  <span className={`flex items-center gap-0.5 text-xs font-medium mb-0.5 ${s.trend === 'up' ? 'text-[#22C55E]' : s.trend === 'down' ? 'text-[#EF4444]' : 'text-[#9B9994]'}`}>
                    {s.trend === 'up' ? <TrendingUp size={10} /> : s.trend === 'down' ? <TrendingDown size={10} /> : null}
                    {s.trendVal}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4">
          {/* Left column */}
          <div className="flex flex-col gap-4">
            {/* Agent Activity Feed */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E5DF]">
                <div>
                  <h2 className="font-semibold text-[#1A1917] text-sm">Agent Activity</h2>
                  <p className="text-[11px] text-[#9B9994]">Live feed of what your agents are doing</p>
                </div>
                <div className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
              </div>
              <div className="divide-y divide-[#F0EEE9]">
                {activities.length === 0 ? (
                  <div className="px-5 py-6 text-center">
                    <p className="text-xs text-[#9B9994]">No agent activity yet. Agents will log their actions here in real time.</p>
                  </div>
                ) : activities.map((activity) => {
                  const agent = getAgentInfo(activity.agent);
                  return (
                    <div key={activity.id} className="flex items-start gap-3 px-5 py-3 hover:bg-[#FAFAF8] transition-colors animate-fade-in-up">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-sm flex-shrink-0 mt-0.5"
                        style={{ backgroundColor: agent.bg }}>
                        {agent.emoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#6B6860]">{agent.name}</p>
                        <p className="text-sm text-[#1A1917] leading-snug">{activity.action}</p>
                      </div>
                      <span className="text-[10px] text-[#9B9994] flex-shrink-0 mt-0.5">{activity.timestamp}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Today's Planner Preview */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E5DF]">
                <div>
                  <h2 className="font-semibold text-[#1A1917] text-sm">Today&apos;s Plan</h2>
                  <p className="text-[11px] text-[#9B9994]">Top tasks for today</p>
                </div>
                <Link href="/flow/daily-planner" className="flex items-center gap-1 text-xs font-medium text-[#5B4EFF] hover:underline">
                  Open planner <ArrowRight size={12} />
                </Link>
              </div>
              <div className="px-5 py-3 flex flex-col gap-2">
                {todayTasks.length === 0 && (
                  <div className="py-4 text-center">
                    <p className="text-xs text-[#9B9994]">No tasks scheduled for today.</p>
                    <Link href="/flow/daily-planner" className="text-[11px] font-semibold text-[#5B4EFF] hover:underline">Add tasks →</Link>
                  </div>
                )}
                {todayTasks.map((task) => {
                  const agent = getAgentInfo(task.agent);
                  return (
                    <div key={task.id} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 border ${task.isRestBlock ? 'border-dashed border-[#22C55E]/40 bg-[#F0FDF4]' : task.completed ? 'border-[#E8E5DF] bg-[#F8F7F4] opacity-60' : 'border-[#E8E5DF] bg-white hover:border-[#D4D0C8]'} transition-all`}>
                      {!task.isRestBlock && (
                        <div className={`w-4 h-4 rounded-full border flex-shrink-0 flex items-center justify-center ${task.completed ? 'bg-[#22C55E] border-[#22C55E]' : 'border-[#D4D0C8]'}`}>
                          {task.completed && <CheckCircle2 size={10} className="text-white" />}
                        </div>
                      )}
                      {task.isRestBlock && <span className="text-sm">🧘</span>}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate ${task.completed ? 'line-through text-[#9B9994]' : task.isRestBlock ? 'text-[#16A34A]' : 'text-[#1A1917]'}`}>
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-[#9B9994]">{task.time}</span>
                          <span className="text-[10px] text-[#9B9994]">·</span>
                          <span className="text-[10px] text-[#9B9994]">{minutesToDuration(task.duration)}</span>
                        </div>
                      </div>
                      <div className="flex-shrink-0 flex items-center gap-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                        style={{ backgroundColor: agent.bg, color: agent.color }}>
                        {agent.emoji}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-4">
            {/* Wellness Status */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-sm text-[#1A1917]">Wellness Status</h3>
                <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
                  wellness.cognitiveLoad === 'critical' ? 'bg-[#FEF2F2] text-[#EF4444]' :
                  wellness.cognitiveLoad === 'high' ? 'bg-[#FFF7ED] text-[#F97316]' :
                  wellness.cognitiveLoad === 'moderate' ? 'bg-[#FFFBEB] text-[#F59E0B]' :
                  'bg-[#F0FDF4] text-[#22C55E]'
                } capitalize`}>
                  {wellness.cognitiveLoad} Load
                </span>
              </div>
              <WellnessBar level={wellness.cognitiveLoad} />
              <p className="text-xs text-[#6B6860] mt-3 leading-relaxed">{wellness.message}</p>
            </div>

            {/* Your Subjects */}
            {subjects.length > 0 && (
              <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-[#1A1917]">Your Subjects</h3>
                  <Link href="/academic/study" className="text-[10px] font-medium text-[#5B4EFF] hover:underline">Study plan →</Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {subjects.map((s, i) => {
                    const PALETTE = ['#EEF0FF','#FFF7ED','#F0FDF4','#FFF0F9','#FFFBEB','#EFF6FF','#FEF2F2','#F5F3FF'];
                    const TEXT    = ['#5B4EFF','#EA580C','#16A34A','#DB2777','#D97706','#2563EB','#DC2626','#7C3AED'];
                    return (
                      <Link
                        key={s}
                        href="/academic/study"
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium transition-opacity hover:opacity-80"
                        style={{ backgroundColor: PALETTE[i % PALETTE.length], color: TEXT[i % TEXT.length] }}
                      >
                        {s}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
            {subjects.length === 0 && (
              <div className="bg-[#F3F1ED] rounded-xl border border-dashed border-[#D4D0C8] p-4 text-center">
                <p className="text-xs text-[#9B9994]">No subjects added yet.</p>
                <Link href="/profile/edit" className="text-[11px] font-semibold text-[#5B4EFF] hover:underline">Add subjects in Profile →</Link>
              </div>
            )}

            {/* Deadlines */}
            <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <h3 className="font-semibold text-sm text-[#1A1917] mb-3">Upcoming Deadlines</h3>
              <div className="flex flex-col gap-2">
                {deadlines.length === 0 ? (
                  <p className="text-xs text-[#9B9994] text-center py-2">No upcoming deadlines.</p>
                ) : deadlines.map((d) => (
                  <div key={d.id} className="flex items-center gap-3">
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#1A1917] truncate">{d.title}</p>
                      <p className="text-[10px] text-[#9B9994]">{d.subject}</p>
                    </div>
                    <span className={`text-[10px] font-semibold flex-shrink-0 ${d.daysLeft <= 5 ? 'text-[#EF4444]' : d.daysLeft <= 10 ? 'text-[#F59E0B]' : 'text-[#9B9994]'}`}>
                      {d.daysLeft}d
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Latest Opportunity */}
            {topOpportunity ? (
              <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-[#1A1917]">Latest Opportunity</h3>
                  <span className="text-[10px] bg-[#EEF0FF] text-[#5B4EFF] font-semibold rounded-full px-2 py-0.5">
                    {topOpportunity.matchScore}% match
                  </span>
                </div>
                <div className="bg-[#FFFBEB] rounded-lg p-3 border border-[#F59E0B]/20">
                  <p className="text-sm font-semibold text-[#1A1917] leading-snug">{topOpportunity.name}</p>
                  <p className="text-[11px] text-[#9B9994] mt-0.5">{topOpportunity.provider} · {topOpportunity.type}</p>
                  <p className="text-xs text-[#6B6860] mt-2 leading-relaxed line-clamp-2">{topOpportunity.matchReason}</p>
                  <div className="flex items-center gap-2 mt-3">
                    <span className="text-[10px] text-[#F59E0B] flex items-center gap-1">
                      <Clock size={9} /> {daysUntil(topOpportunity.deadline)}d left
                    </span>
                    <Link href="/arc-match" className="ml-auto text-[11px] font-medium text-[#5B4EFF] hover:underline">
                      View Details →
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#F3F1ED] rounded-xl border border-dashed border-[#D4D0C8] p-4 text-center">
                <p className="text-xs text-[#9B9994]">No opportunities found yet.</p>
                <Link href="/arc-match" className="text-[11px] font-semibold text-[#5B4EFF] hover:underline">Browse opportunities →</Link>
              </div>
            )}

            {/* Goal Progress */}
            {goalProgress ? (
              <div className="bg-white rounded-xl border border-[#E8E5DF] p-4">
                <h3 className="font-semibold text-sm text-[#1A1917] mb-3">Goal Progress</h3>
                <p className="text-xs font-medium text-[#1A1917] mb-2 leading-snug">{goalProgress.title}</p>
                <div className="h-2 bg-[#F0EEE9] rounded-full overflow-hidden mb-2">
                  <div className="h-full bg-[#5B4EFF] rounded-full" style={{ width: `${goalProgress.overall}%` }} />
                </div>
                <p className="text-[11px] text-[#9B9994]">{goalProgress.overall}% of milestones complete</p>
                <div className="flex flex-col gap-1.5 mt-3">
                  {goalProgress.milestones.slice(0, 3).map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center flex-shrink-0 ${m.done ? 'bg-[#22C55E]' : 'border border-[#D4D0C8]'}`}>
                        {m.done && <span className="text-white text-[8px]">✓</span>}
                      </div>
                      <p className={`text-[11px] truncate ${m.done ? 'line-through text-[#9B9994]' : 'text-[#6B6860]'}`}>{m.title}</p>
                      {!m.done && m.progress && (
                        <span className="text-[10px] text-[#9B9994] flex-shrink-0">{m.progress}%</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#F3F1ED] rounded-xl border border-dashed border-[#D4D0C8] p-4 text-center">
                <p className="text-xs text-[#9B9994]">No goal set yet.</p>
                <Link href="/profile" className="text-[11px] font-semibold text-[#5B4EFF] hover:underline">Set a goal in Profile →</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
