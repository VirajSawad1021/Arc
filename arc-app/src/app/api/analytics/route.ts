import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { getResolvedUser } from '@/lib/supabaseAdmin';
import { taskStore } from '@/lib/store';
import { format, subDays } from 'date-fns';

// Consistent colour palette per subject
const SUBJECT_COLORS: [string, string][] = [
  ['physics',   '#6366F1'],
  ['chemistry', '#EC4899'],
  ['math',      '#F59E0B'],
  ['biology',   '#22C55E'],
  ['cs',        '#14B8A6'],
  ['english',   '#3B82F6'],
  ['research',  '#8B5CF6'],
  ['wellness',  '#10B981'],
];

function colorFor(subject: string): string {
  const s = subject.toLowerCase();
  for (const [key, col] of SUBJECT_COLORS) {
    if (s.startsWith(key)) return col;
  }
  const palette = ['#6366F1','#EC4899','#F59E0B','#22C55E','#14B8A6','#3B82F6','#8B5CF6','#EF4444'];
  return palette[subject.charCodeAt(0) % palette.length];
}

function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

/**
 * GET /api/analytics
 * Returns aggregated stats computed from planner_tasks — no extra tables needed.
 */
export async function GET() {
  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  type Row = { date: string; duration: number; subject: string | null; completed: boolean };
  let rows: Row[] = [];

  if (userId && supabase) {
    const { data, error } = await supabase
      .from('planner_tasks')
      .select('date, duration, subject, completed')
      .eq('user_id', userId)
      .eq('is_rest_block', false);
    if (!error && data) rows = data as Row[];
  } else {
    rows = taskStore.getAll().filter(t => !t.isRestBlock).map(t => ({
      date: t.date, duration: t.duration, subject: t.subject ?? null, completed: t.completed,
    }));
  }

  const done = rows.filter(r => r.completed);

  // ── Key metrics ───────────────────────────────────────────────────────
  const totalStudyHours = Math.round((done.reduce((s, r) => s + r.duration, 0) / 60) * 10) / 10;
  const subjectsStudied = new Set(done.map(r => r.subject ?? 'other')).size;
  const tasksCompleted  = done.length;

  // streak: consecutive calendar days with ≥1 completed task
  const doneDates = [...new Set(done.map(r => r.date))].sort().reverse();
  let currentStreak = 0;
  for (let i = 0; i < 365; i++) {
    const d = format(subDays(new Date(), i), 'yyyy-MM-dd');
    if (doneDates.includes(d)) { currentStreak++; }
    else if (i > 0) break;
  }

  // ── Subject breakdown ─────────────────────────────────────────────────
  const subMap: Record<string, number> = {};
  done.forEach(r => {
    const sub = cap(r.subject ?? 'other');
    subMap[sub] = (subMap[sub] ?? 0) + r.duration / 60;
  });
  const subjectBreakdown = Object.entries(subMap)
    .sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([subject, h]) => ({ subject, hours: Math.round(h * 10) / 10, color: colorFor(subject) }));

  // ── Daily hours (last 7 days) for stacked bar chart ───────────────────
  const last7 = Array.from({ length: 7 }, (_, i) => ({
    dateStr: format(subDays(new Date(), 6 - i), 'yyyy-MM-dd'),
    label:   format(subDays(new Date(), 6 - i), 'EEE'),
  }));

  const allSubs = [...new Set(
    done.filter(r => last7.some(d => d.dateStr === r.date)).map(r => (r.subject ?? 'other').toLowerCase())
  )];

  const dailyHours = last7.map(({ dateStr, label }) => {
    const dayRows = done.filter(r => r.date === dateStr);
    const entry: Record<string, string | number> = { day: label };
    allSubs.forEach(sub => {
      entry[sub] = Math.round(dayRows
        .filter(r => (r.subject ?? 'other').toLowerCase() === sub)
        .reduce((s, r) => s + r.duration / 60, 0) * 10) / 10;
    });
    return entry;
  });

  // subjects meta for the BarChart dataKeys
  const barSubjects = allSubs.map(sub => ({ key: sub, label: cap(sub), color: colorFor(sub) }));

  // ── Focus quality history (last 30 days) ─────────────────────────────
  // Proxy score: tasks_completed × 12, capped at 100
  const focusQualityHistory = Array.from({ length: 30 }, (_, i) => {
    const d = subDays(new Date(), 29 - i);
    const count = done.filter(r => r.date === format(d, 'yyyy-MM-dd')).length;
    return { day: format(d, 'MMM d'), score: Math.min(100, count * 12) };
  });

  // ── Weekly heatmap: subject × day-of-week (avg hours, last 4 weeks) ──
  const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const last28 = Array.from({ length: 28 }, (_, i) => format(subDays(new Date(), i), 'yyyy-MM-dd'));
  const last28Rows = done.filter(r => last28.includes(r.date));
  const heatSubjects = [...new Set(done.map(r => cap(r.subject ?? 'other')))].slice(0, 8);
  const heatHours: Record<string, number[]> = {};
  heatSubjects.forEach(sub => {
    const subRows = last28Rows.filter(r => cap(r.subject ?? 'other') === sub);
    heatHours[sub] = DOW_LABELS.map((_, di) => {
      const isoDay = di + 1; // 1=Mon … 7=Sun
      const total = subRows
        .filter(r => {
          const js = new Date(r.date).getDay(); // 0=Sun
          return (js === 0 ? 7 : js) === isoDay;
        })
        .reduce((s, r) => s + r.duration / 60, 0);
      return Math.round((total / 4) * 10) / 10; // avg over 4 weeks
    });
  });
  const heatmap = { subjects: heatSubjects, days: DOW_LABELS, hours: heatHours };

  return NextResponse.json({
    totalStudyHours, subjectsStudied, currentStreak, tasksCompleted,
    subjectBreakdown, dailyHours, barSubjects, focusQualityHistory, heatmap,
  });
}
