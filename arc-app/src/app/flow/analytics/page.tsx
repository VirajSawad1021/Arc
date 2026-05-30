'use client';
import { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell,
  LineChart, Line, ResponsiveContainer,
} from 'recharts';
import type { PlannerTask } from '@/types';
import AppLayout from '@/components/layout/AppLayout';
import { getAgentInfo } from '@/lib/utils';

type AnalyticsCharts = {
  subjectBreakdown: { subject: string; hours: number; color: string }[];
  dailyHours: Record<string, string | number>[];
  barSubjects: { key: string; label: string; color: string }[];
  focusQualityHistory: { day: string; score: number }[];
  heatmap: { subjects: string[]; days: string[]; hours: Record<string, number[]> };
};

const FALLBACK_CHARTS: AnalyticsCharts = {
  subjectBreakdown: [],
  dailyHours: [],
  barSubjects: [],
  focusQualityHistory: [],
  heatmap: { subjects: [], days: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], hours: {} },
};

const AGENT_INSIGHTS = [
  { agent: 'study', text: 'You study Physics most effectively on Tuesday mornings — 34% higher focus quality than average.' },
  { agent: 'study', text: 'Organic Chemistry has received 80% less study time than your other subjects this week.' },
  { agent: 'wellness', text: 'Your focus sessions on Wednesday afternoons are consistently shorter. Consider scheduling deep work in the morning.' },
  { agent: 'wellness', text: 'Your average focus quality improved by 14% compared to last week. Keep it up!' },
  { agent: 'grade', text: 'If current study patterns continue, your Mathematics grade may end at 84% vs your target of 90%. Added 3 corrective tasks.' },
];



function getHeatColor(hours: number, max: number): string {
  const ratio = hours / max;
  if (ratio > 0.8) return '#5B4EFF';
  if (ratio > 0.6) return '#818CF8';
  if (ratio > 0.4) return '#A5B4FC';
  if (ratio > 0.2) return '#C7D2FE';
  return '#F0EEE9';
}

export default function StudyAnalyticsPage() {
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [liveCharts, setLiveCharts] = useState<AnalyticsCharts>(FALLBACK_CHARTS);

  useEffect(() => {
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => { if (Array.isArray(res?.data)) setTasks(res.data); })
      .catch(() => {});
    fetch('/api/analytics')
      .then(r => r.json())
      .then(res => { if (res?.subjectBreakdown) setLiveCharts(res as AnalyticsCharts); })
      .catch(() => {});
  }, []);

  const completedTasks = tasks.filter(t => t.completed && !t.isRestBlock);
  const totalStudyHours = Math.round((completedTasks.reduce((s, t) => s + t.duration, 0) / 60) * 10) / 10;
  const subjectsStudied = new Set(completedTasks.map(t => t.subject).filter(Boolean)).size;
  const currentStreak = (() => {
    const dates = [...new Set(completedTasks.map(t => t.date))].sort().reverse();
    if (!dates.length) return 0;
    let streak = 1;
    for (let i = 0; i < dates.length - 1; i++) {
      const diff = (new Date(dates[i]).getTime() - new Date(dates[i + 1]).getTime()) / 86400000;
      if (diff === 1) streak++; else break;
    }
    return streak;
  })();

  const heatData = liveCharts.heatmap;
  const allHeatVals = Object.values(heatData.hours).flat();
  const maxHeat = allHeatVals.length ? Math.max(...allHeatVals) : 1;

  return (
    <AppLayout>
      <div className="p-6 max-w-[1300px]">
        <h1 className="text-xl font-bold text-[#1A1917] mb-1">Study Analytics</h1>
        <p className="text-sm text-[#9B9994] mb-6">Powered by Wellness Agent + Study Agent insights</p>

        {/* Key metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Total Study Hours', value: `${totalStudyHours}h`, sub: 'completed tasks', color: '#5B4EFF' },
            { label: 'Subjects Studied', value: subjectsStudied || '—', sub: 'subjects', color: '#EC4899' },
            { label: 'Study Streak', value: `${currentStreak}d`, sub: 'current streak', color: '#F59E0B' },
            { label: 'Tasks Completed', value: completedTasks.length, sub: 'all time', color: '#22C55E' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-[#E8E5DF] p-4">
              <p className="text-[11px] text-[#9B9994] uppercase tracking-wide font-medium mb-1">{s.label}</p>
              <p className="text-3xl font-bold" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[10px] text-[#9B9994] mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* Time Per Subject bar chart */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
            <h3 className="font-semibold text-sm text-[#1A1917] mb-4">Time Per Subject — This Week</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={liveCharts.dailyHours} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EEE9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9B9994' }} />
                <YAxis tick={{ fontSize: 10, fill: '#9B9994' }} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E8E5DF' }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {liveCharts.barSubjects.map(s => (
                  <Bar key={s.key} dataKey={s.key} stackId="a" fill={s.color} name={s.label} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Subject distribution donut */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
            <h3 className="font-semibold text-sm text-[#1A1917] mb-4">Subject Distribution</h3>
            <div className="flex items-center gap-6">
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie
                    data={liveCharts.subjectBreakdown}
                    cx="50%" cy="50%"
                    innerRadius={50} outerRadius={80}
                    dataKey="hours"
                    nameKey="subject"
                  >
                    {liveCharts.subjectBreakdown.map((entry) => (
                      <Cell key={entry.subject} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E8E5DF' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 flex-1">
                {liveCharts.subjectBreakdown.length === 0 ? (
                  <p className="text-xs text-[#9B9994]">No data yet</p>
                ) : liveCharts.subjectBreakdown.map(s => (
                  <div key={s.subject} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="text-xs text-[#1A1917] flex-1">{s.subject}</span>
                    <span className="text-xs font-semibold text-[#1A1917]">{s.hours}h</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* Focus quality line chart */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
            <h3 className="font-semibold text-sm text-[#1A1917] mb-4">Focus Quality — Last 30 Days</h3>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={liveCharts.focusQualityHistory} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EEE9" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#9B9994' }} interval={4} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9B9994' }} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E8E5DF' }} />
                <Line type="monotone" dataKey="score" stroke="#5B4EFF" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Weak Topic Heat Map */}
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
            <h3 className="font-semibold text-sm text-[#1A1917] mb-1">Weak Topic Heat Map</h3>
            <p className="text-[10px] text-[#9B9994] mb-3">Darker = more study time · avg over last 4 weeks · Light cells = weak spots</p>
            {heatData.subjects.length === 0 ? (
              <p className="text-xs text-[#9B9994] py-4 text-center">No study data yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="text-[9px] w-full">
                  <thead>
                    <tr>
                      <td className="pr-2" />
                      {heatData.days.map(d => (
                        <td key={d} className="px-0.5 pb-1 text-center text-[#9B9994] font-medium">{d}</td>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {heatData.subjects.map(subject => (
                      <tr key={subject}>
                        <td className="pr-2 text-[#6B6860] font-medium py-0.5 whitespace-nowrap">{subject}</td>
                        {(heatData.hours[subject] ?? heatData.days.map(() => 0)).map((h, i) => (
                          <td key={i} className="px-0.5 py-0.5">
                            <div
                              className="w-full h-6 rounded flex items-center justify-center text-[8px] font-medium transition-all hover:scale-110 cursor-default"
                              style={{
                                backgroundColor: getHeatColor(h, maxHeat),
                                color: h / maxHeat > 0.5 ? 'white' : '#6B7280',
                                minWidth: 34,
                              }}
                              title={`${subject} · ${heatData.days[i]}: ${h}h avg`}
                            >
                              {h > 0 ? `${h}h` : '—'}
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Agent Insights */}
        <div className="bg-white rounded-xl border border-[#E8E5DF] p-5">
          <h3 className="font-semibold text-sm text-[#1A1917] mb-4">Agent Insights</h3>
          <div className="flex flex-col gap-3">
            {AGENT_INSIGHTS.map((insight, i) => {
              const agent = getAgentInfo(insight.agent);
              return (
                <div key={i} className="flex items-start gap-3 rounded-lg p-3 border border-[#F0EEE9] bg-[#FAFAF8]">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-sm flex-shrink-0" style={{ backgroundColor: agent.bg }}>
                    {agent.emoji}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold mb-0.5" style={{ color: agent.color }}>{agent.name}</p>
                    <p className="text-xs text-[#1A1917] leading-relaxed">{insight.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
