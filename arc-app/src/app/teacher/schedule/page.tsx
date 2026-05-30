'use client';
import AppLayout from '@/components/layout/AppLayout';
import { Calendar, Clock, MapPin, Plus, Users } from 'lucide-react';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HOURS = ['8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM'];

const SCHEDULE_ITEMS = [
  { day: 'Mon', start: 10, duration: 1.5, label: 'CS401 — Adv. ML', room: 'LT-3', type: 'class', color: '#5B4EFF', bg: '#EEF2FF', students: 68 },
  { day: 'Tue', start: 14, duration: 1.5, label: 'CS312 — DSA', room: 'LT-1', type: 'class', color: '#0EA5E9', bg: '#E0F2FE', students: 120 },
  { day: 'Wed', start: 10, duration: 1.5, label: 'CS401 — Adv. ML', room: 'LT-3', type: 'class', color: '#5B4EFF', bg: '#EEF2FF', students: 68 },
  { day: 'Wed', start: 16, duration: 1, label: 'CS491 — Research Methods', room: 'SR-7', type: 'class', color: '#22C55E', bg: '#F0FDF4', students: 22 },
  { day: 'Thu', start: 14, duration: 1.5, label: 'CS312 — DSA', room: 'LT-1', type: 'class', color: '#0EA5E9', bg: '#E0F2FE', students: 120 },
  { day: 'Thu', start: 11, duration: 1, label: 'Office Hours', room: 'Faculty Room 2B', type: 'office', color: '#F59E0B', bg: '#FEF3C7', students: 0 },
  { day: 'Fri', start: 10, duration: 1.5, label: 'CS401 — Adv. ML', room: 'LT-3', type: 'class', color: '#5B4EFF', bg: '#EEF2FF', students: 68 },
  { day: 'Fri', start: 14, duration: 2, label: 'Faculty Meeting', room: 'Conference Room A', type: 'admin', color: '#EF4444', bg: '#FEE2E2', students: 0 },
];

const DAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4 };
const START_HOUR = 8;

export default function TeacherSchedulePage() {
  return (
    <AppLayout role="teacher">
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Schedule</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Week of Feb 23 · Spring 2026</p>
          </div>
          <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4]">
            <Plus size={12} /> Add Block
          </button>
        </div>

        {/* Calendar grid */}
        <div className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="grid border-b border-[#E8E5DF]" style={{ gridTemplateColumns: '60px repeat(5, 1fr)' }}>
            <div className="border-r border-[#E8E5DF] p-2" />
            {DAYS.map(day => (
              <div key={day} className="border-r border-[#E8E5DF] last:border-0 p-3 text-center">
                <p className="text-xs font-bold text-[#1A1917]">{day}</p>
              </div>
            ))}
          </div>

          {/* Grid body */}
          <div className="relative" style={{ minHeight: `${HOURS.length * 60}px` }}>
            {/* Hour lines */}
            {HOURS.map((hr, i) => (
              <div key={hr} className="grid border-b border-[#F3F1ED] last:border-0" style={{ gridTemplateColumns: '60px repeat(5, 1fr)', height: '60px' }}>
                <div className="border-r border-[#E8E5DF] px-2 py-1">
                  <p className="text-[9px] text-[#D4D0C8]">{hr}</p>
                </div>
                {DAYS.map(day => (
                  <div key={day} className="border-r border-[#E8E5DF] last:border-0" />
                ))}
              </div>
            ))}

            {/* Events overlay */}
            {SCHEDULE_ITEMS.map((item, idx) => {
              const col = DAY_INDEX[item.day];
              const topPx = (item.start - START_HOUR) * 60;
              const heightPx = item.duration * 60 - 4;
              const leftPct = (col / 5) * 100;
              const widthPct = (1 / 5) * 100;
              return (
                <div
                  key={idx}
                  className="absolute rounded-xl p-2 border text-left overflow-hidden"
                  style={{
                    top: `${topPx + 2}px`, height: `${heightPx}px`,
                    left: `calc(60px + ${leftPct}% + 3px)`,
                    width: `calc(${widthPct}% - 6px)`,
                    backgroundColor: item.bg, borderColor: item.color + '40',
                  }}
                >
                  <p className="text-[10px] font-bold leading-snug" style={{ color: item.color }}>{item.label}</p>
                  <p className="text-[9px] mt-0.5" style={{ color: item.color + 'AA' }}>{item.room}</p>
                  {item.students > 0 && <p className="text-[9px]" style={{ color: item.color + 'AA' }}>{item.students} students</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
