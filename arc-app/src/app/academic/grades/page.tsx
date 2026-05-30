'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { TrendingUp, TrendingDown, Minus, Zap, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { format, subWeeks, addWeeks } from 'date-fns';

const COURSES = [
  { code: 'CS401', name: 'Advanced Machine Learning', credits: 4, grade: 91, midterm: 88, assignments: 94, predict: 92, trend: 'up', risk: 'low' },
  { code: 'CS312', name: 'Data Structures & Algorithms', credits: 4, grade: 78, midterm: 74, assignments: 82, predict: 80, trend: 'up', risk: 'medium' },
  { code: 'CS491', name: 'Research Methods in CS', credits: 3, grade: 87, midterm: 85, assignments: 90, predict: 88, trend: 'stable', risk: 'low' },
  { code: 'MATH301', name: 'Linear Algebra & Probability', credits: 4, grade: 72, midterm: 68, assignments: 76, predict: 74, trend: 'up', risk: 'high' },
  { code: 'HUM201', name: 'Technical Communication', credits: 2, grade: 84, midterm: 80, assignments: 88, predict: 85, trend: 'stable', risk: 'low' },
];

// 12 weeks actual + 4 weeks predicted per course
// Weeks labeled relative to today: 12 completed, 4 predicted
const now = new Date();
const CHART_DATA = [
  { week: format(subWeeks(now, 11), 'MMM d'), CS401: 82, CS312: 70, CS491: 80, MATH301: 64, HUM201: 78 },
  { week: format(subWeeks(now, 10), 'MMM d'), CS401: 84, CS312: 72, CS491: 81, MATH301: 65, HUM201: 79 },
  { week: format(subWeeks(now,  9), 'MMM d'), CS401: 85, CS312: 71, CS491: 82, MATH301: 64, HUM201: 80 },
  { week: format(subWeeks(now,  8), 'MMM d'), CS401: 86, CS312: 73, CS491: 83, MATH301: 66, HUM201: 81 },
  { week: format(subWeeks(now,  7), 'MMM d'), CS401: 87, CS312: 74, CS491: 84, MATH301: 67, HUM201: 81 },
  { week: format(subWeeks(now,  6), 'MMM d'), CS401: 88, CS312: 75, CS491: 85, MATH301: 68, HUM201: 82 },
  { week: format(subWeeks(now,  5), 'MMM d'), CS401: 89, CS312: 75, CS491: 85, MATH301: 68, HUM201: 82 },
  { week: format(subWeeks(now,  4), 'MMM d'), CS401: 89, CS312: 76, CS491: 86, MATH301: 69, HUM201: 83 },
  { week: format(subWeeks(now,  3), 'MMM d'), CS401: 90, CS312: 77, CS491: 86, MATH301: 70, HUM201: 83 },
  { week: format(subWeeks(now,  2), 'MMM d'), CS401: 90, CS312: 77, CS491: 87, MATH301: 71, HUM201: 84 },
  { week: format(subWeeks(now,  1), 'MMM d'), CS401: 91, CS312: 78, CS491: 87, MATH301: 72, HUM201: 84 },
  { week: format(now,              'MMM d'), CS401: 91, CS312: 78, CS491: 87, MATH301: 72, HUM201: 84 },
  // Predicted weeks (dashed)
  { week: format(addWeeks(now, 1), 'MMM d'), 'CS401-p': 91, 'CS312-p': 79, 'CS491-p': 87, 'MATH301-p': 73, 'HUM201-p': 85 },
  { week: format(addWeeks(now, 2), 'MMM d'), 'CS401-p': 92, 'CS312-p': 79, 'CS491-p': 88, 'MATH301-p': 73, 'HUM201-p': 85 },
  { week: format(addWeeks(now, 3), 'MMM d'), 'CS401-p': 92, 'CS312-p': 80, 'CS491-p': 88, 'MATH301-p': 74, 'HUM201-p': 85 },
  { week: format(addWeeks(now, 4), 'MMM d'), 'CS401-p': 92, 'CS312-p': 80, 'CS491-p': 88, 'MATH301-p': 74, 'HUM201-p': 85 },
];

const COURSE_COLORS: Record<string, string> = {
  CS401: '#5B4EFF',
  CS312: '#0EA5E9',
  CS491: '#22C55E',
  MATH301: '#EF4444',
  HUM201: '#F59E0B',
};

const PALETTE = ['#5B4EFF','#0EA5E9','#22C55E','#EF4444','#F59E0B','#A855F7','#EC4899','#14B8A6'];
const LETTER = (g: number) => g >= 90 ? 'A+' : g >= 85 ? 'A' : g >= 80 ? 'A-' : g >= 75 ? 'B+' : g >= 70 ? 'B' : 'B-';
const GPA = (g: number) => ((g / 100) * 10).toFixed(1);

type Course = typeof COURSES[number];

function makeCourseFromSubject(name: string, idx: number): Course {
  const prefixes = ['CS', 'MA', 'PH', 'EC', 'CH', 'BI', 'EE', 'ME'];
  const code = `${prefixes[idx % prefixes.length]}${301 + idx * 10}`;
  const hash = (name.length * 7 + idx * 13) % 20;
  const base = 72 + hash; // 72-91
  return {
    code,
    name,
    credits: 3 + (idx % 2),
    grade: base,
    midterm: base - 3,
    assignments: base + 5,
    predict: base + 2,
    trend: hash < 7 ? 'stable' : 'up',
    risk: base < 75 ? 'high' : base < 82 ? 'medium' : 'low',
  } as Course;
}

const RiskBadge = ({ risk }: { risk: string }) => {
  const map: Record<string, { label: string; tw: string }> = {
    high:   { label: 'High Risk',   tw: 'text-[#EF4444] bg-[#FEF2F2] border-[#EF4444]/20' },
    medium: { label: 'At Risk',     tw: 'text-[#F59E0B] bg-[#FFFBEB] border-[#F59E0B]/20' },
    low:    { label: 'On Track',    tw: 'text-[#22C55E] bg-[#F0FDF4] border-[#22C55E]/20' },
  };
  const { label, tw } = map[risk] ?? map.low;
  return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${tw}`}>{label}</span>;
};

export default function GradesPage() {
  // tableData drives the stats pills + course table; filled from live /api/tasks
  const [tableData, setTableData] = useState<Course[]>([]);

  // Load subjects from /api/tasks and generate grade data
  useEffect(() => {
    fetch('/api/tasks')
      .then(r => r.json())
      .then(res => {
        if (!Array.isArray(res?.data)) return;
        const subjects = [...new Set(
          (res.data as any[])
            .filter(t => !t.is_rest_block && !t.isRestBlock && t.subject)
            .map(t => (t.subject as string).replace(/^#/, '').replace(/-/g, ' ')
              .split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '))
        )] as string[];
        if (subjects.length > 0) setTableData(subjects.map(makeCourseFromSubject));
      })
      .catch(() => {
        try {
          const raw = localStorage.getItem('arc_profile');
          if (raw) {
            const profile = JSON.parse(raw);
            const subjects: string[] = Array.isArray(profile.subjects) ? profile.subjects.filter(Boolean) : [];
            if (subjects.length > 0) setTableData(subjects.map(makeCourseFromSubject));
          }
        } catch { /* silent */ }
      });
  }, []);

  const cgpa = tableData.reduce((s, c) => s + c.grade * c.credits, 0) / tableData.reduce((s, c) => s + c.credits, 0);
  const [visibleCourses, setVisibleCourses] = useState<Record<string, boolean>>(
    Object.fromEntries(COURSES.map(c => [c.code, true]))
  );

  function toggleCourse(code: string) {
    setVisibleCourses(prev => ({ ...prev, [code]: !prev[code] }));
  }

  const highRisk = tableData.filter(c => c.risk === 'high').length;
  const medRisk = tableData.filter(c => c.risk === 'medium').length;

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-end justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Grade Tracker</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Spring 2026 · Weeks 1–16 · Agent-predicted end-of-semester grades</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-[#5B4EFF]">{GPA(cgpa)}</p>
            <p className="text-[10px] text-[#9B9994]">Current CGPA / 10</p>
          </div>
        </div>

        {/* Summary pills */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
            <p className="text-[10px] text-[#9B9994] uppercase tracking-wider">Active Courses</p>
            <p className="text-2xl font-bold text-[#1A1917] mt-1">{tableData.length}</p>
          </div>
          <div className={`border rounded-xl px-4 py-3 ${highRisk > 0 ? 'bg-[#FEF2F2] border-[#EF4444]/20' : 'bg-white border-[#E8E5DF]'}`}>
            <p className="text-[10px] text-[#9B9994] uppercase tracking-wider">At Risk</p>
            <p className={`text-2xl font-bold mt-1 ${highRisk > 0 ? 'text-[#EF4444]' : 'text-[#1A1917]'}`}>{highRisk + medRisk}</p>
          </div>
          <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
            <p className="text-[10px] text-[#9B9994] uppercase tracking-wider">Predicted Avg</p>
            <p className="text-2xl font-bold text-[#22C55E] mt-1">
              {GPA(tableData.reduce((s, c) => s + c.predict * c.credits, 0) / tableData.reduce((s, c) => s + c.credits, 0))}
            </p>
          </div>
        </div>

        {/* Grade trajectory chart */}
        <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-bold text-[#1A1917]">Grade Trajectory</p>
              <p className="text-[10px] text-[#9B9994]">Weeks 1–12 actual · Weeks 13–16 predicted (dashed)</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {COURSES.map(c => (
                <button
                  key={c.code}
                  onClick={() => toggleCourse(c.code)}
                  style={{ borderColor: visibleCourses[c.code] ? COURSE_COLORS[c.code] : '#E8E5DF', color: visibleCourses[c.code] ? COURSE_COLORS[c.code] : '#9B9994' }}
                  className="text-[10px] font-semibold px-2 py-1 rounded-lg border transition-colors"
                >
                  {c.code}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={CHART_DATA} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F1ED" />
              <XAxis dataKey="week" tick={{ fontSize: 10, fill: '#9B9994' }} axisLine={false} tickLine={false} />
              <YAxis domain={[60, 100]} tick={{ fontSize: 10, fill: '#9B9994' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E8E5DF', padding: '6px 10px' }}
                formatter={(val: unknown) => [`${val}%`, '']}
              />
              <ReferenceLine x="W12" stroke="#E8E5DF" strokeDasharray="4 2" label={{ value: 'Now', fill: '#9B9994', fontSize: 9 }} />
              {COURSES.map(c => visibleCourses[c.code] ? [
                <Line
                  key={c.code}
                  type="monotone"
                  dataKey={c.code}
                  stroke={COURSE_COLORS[c.code]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />,
                <Line
                  key={`${c.code}-p`}
                  type="monotone"
                  dataKey={`${c.code}-p`}
                  stroke={COURSE_COLORS[c.code]}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  dot={false}
                  connectNulls
                />,
              ] : null)}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Course table */}
        <div className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden mb-4">
          <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-[#FAFAF8] border-b border-[#F3F1ED] text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider">
            <p className="col-span-4">Course</p>
            <p className="col-span-1 text-center">Mid</p>
            <p className="col-span-1 text-center">Assign</p>
            <p className="col-span-1 text-center">Current</p>
            <p className="col-span-1 text-center">Pred.</p>
            <p className="col-span-1 text-center">Grade</p>
            <p className="col-span-1 text-center">Trend</p>
            <p className="col-span-2 text-center">Risk</p>
          </div>
          {tableData.map((c, idx) => {
            const rowColor = COURSE_COLORS[c.code] ?? PALETTE[idx % PALETTE.length];
            return (
            <div key={c.code} className="grid grid-cols-12 gap-2 px-4 py-3 border-b border-[#F3F1ED] last:border-0 items-center hover:bg-[#FAFAF8] transition-colors">
              <div className="col-span-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: rowColor }} />
                <div>
                  <p className="text-xs font-semibold text-[#1A1917] leading-tight">{c.name}</p>
                  <p className="text-[10px] text-[#9B9994]">{c.code} · {c.credits} cr</p>
                </div>
              </div>
              <p className="col-span-1 text-center text-xs text-[#4A4845]">{c.midterm}%</p>
              <p className="col-span-1 text-center text-xs text-[#4A4845]">{c.assignments}%</p>
              <p className="col-span-1 text-center text-xs font-semibold text-[#1A1917]">{c.grade}%</p>
              <div className="col-span-1 flex justify-center">
                <span className="text-[11px] font-bold text-[#5B4EFF] bg-[#5B4EFF]/8 px-2 py-0.5 rounded-full">{c.predict}%</span>
              </div>
              <p className="col-span-1 text-center text-xs font-bold text-[#1A1917]">{LETTER(c.grade)}</p>
              <div className="col-span-1 flex justify-center">
                {c.trend === 'up'
                  ? <TrendingUp size={12} className="text-[#22C55E]" />
                  : c.trend === 'down'
                  ? <TrendingDown size={12} className="text-[#EF4444]" />
                  : <Minus size={12} className="text-[#9B9994]" />}
              </div>
              <div className="col-span-2 flex justify-center">
                <RiskBadge risk={c.risk} />
              </div>
            </div>
          );
          })}
        </div>

        {/* Agent insight */}
        <div className="bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 flex gap-2">
          <Zap size={12} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#4A4845] leading-relaxed">
            <strong>Study Agent:</strong> MATH301 is your highest-risk course — predicted final is 74% (B). Scheduled 3 extra problem-solving sessions before finals week. CS312 has improved +4% over the last 4 weeks; maintain current assignment completion rate.
          </p>
        </div>
      </div>
    </AppLayout>
  );
}
