'use client';
import AppLayout from '@/components/layout/AppLayout';
import { Users, BookOpen, Calendar, ClipboardList, TrendingUp, ChevronRight } from 'lucide-react';

const CLASSES = [
  {
    id: 'c1', code: 'CS401', name: 'Advanced Machine Learning', semester: 'Spring 2026',
    students: 68, avgAttendance: 87, avgGrade: 82, nextClass: 'Mon 10:00 AM', room: 'LT-3',
    pending: { assignments: 2, grading: 14 }, color: '#5B4EFF',
  },
  {
    id: 'c2', code: 'CS312', name: 'Data Structures & Algorithms', semester: 'Spring 2026',
    students: 120, avgAttendance: 79, avgGrade: 76, nextClass: 'Tue 2:00 PM', room: 'LT-1',
    pending: { assignments: 1, grading: 28 }, color: '#0EA5E9',
  },
  {
    id: 'c3', code: 'CS491', name: 'Research Methods in CS', semester: 'Spring 2026',
    students: 22, avgAttendance: 95, avgGrade: 88, nextClass: 'Wed 4:00 PM', room: 'SR-7',
    pending: { assignments: 0, grading: 5 }, color: '#22C55E',
  },
];

export default function TeacherClassesPage() {
  return (
    <AppLayout role="teacher">
      <div className="h-full overflow-y-auto px-6 py-5">
        <h1 className="text-xl font-bold text-[#1A1917] mb-1">My Classes</h1>
        <p className="text-xs text-[#9B9994] mb-5">Spring 2026 · 3 active courses</p>
        <div className="flex flex-col gap-4">
          {CLASSES.map(cls => (
            <div key={cls.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-5 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white flex-shrink-0" style={{ backgroundColor: cls.color }}>
                    {cls.code.slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1A1917]">{cls.name}</p>
                    <p className="text-[11px] text-[#9B9994]">{cls.code} · {cls.semester}</p>
                  </div>
                </div>
                <button className="flex items-center gap-1 text-[10px] font-semibold text-[#5B4EFF] bg-[#5B4EFF]/8 px-3 py-1.5 rounded-lg hover:bg-[#5B4EFF]/15">
                  Enter Class <ChevronRight size={9} />
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                {[
                  { label: 'Students', value: cls.students, icon: Users },
                  { label: 'Attendance', value: `${cls.avgAttendance}%`, icon: TrendingUp },
                  { label: 'Avg Grade', value: `${cls.avgGrade}%`, icon: BookOpen },
                  { label: 'Next Class', value: cls.nextClass, icon: Calendar },
                ].map(m => (
                  <div key={m.label} className="bg-[#FAFAF8] rounded-xl px-3 py-2">
                    <p className="text-[9px] text-[#9B9994]">{m.label}</p>
                    <p className="text-sm font-bold text-[#1A1917] mt-0.5">{m.value}</p>
                  </div>
                ))}
              </div>
              {(cls.pending.assignments > 0 || cls.pending.grading > 0) && (
                <div className="flex gap-2">
                  {cls.pending.assignments > 0 && (
                    <span className="flex items-center gap-1 text-[10px] bg-[#FEF3C7] text-[#F59E0B] px-2.5 py-1 rounded-full font-medium">
                      <ClipboardList size={9} /> {cls.pending.assignments} assignment{cls.pending.assignments > 1 ? 's' : ''} to post
                    </span>
                  )}
                  {cls.pending.grading > 0 && (
                    <span className="flex items-center gap-1 text-[10px] bg-[#FEE2E2] text-[#EF4444] px-2.5 py-1 rounded-full font-medium">
                      {cls.pending.grading} submissions awaiting grades
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
