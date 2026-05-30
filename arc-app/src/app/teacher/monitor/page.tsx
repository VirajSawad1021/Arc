'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { AlertCircle, Eye, Zap, Mail, Video, Users, CheckCircle, Copy, X, ChevronDown, ChevronUp } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

const STUDENTS = [
  { name: 'Arjun Nair',      email: 'arjun.nair@bits.ac.in',      course: 'CS401', attendance: 61, grade: 58, risk: 'high',   flag: 'Missed 4 consecutive classes + assignment overdue 8 days',       suggestion: 'Draft check-in email with resource links' },
  { name: 'Meera Iyer',      email: 'meera.iyer@bits.ac.in',      course: 'CS312', attendance: 72, grade: 63, risk: 'medium', flag: 'Grade dropped 15% since mid-semester',                           suggestion: 'Schedule 1:1 — topic confusion likely' },
  { name: 'Siddharth Ray',   email: 'siddharth.ray@bits.ac.in',   course: 'CS401', attendance: 78, grade: 69, risk: 'medium', flag: 'Engagement signals low for past 2 weeks',                        suggestion: 'Check if personal issues are affecting performance' },
  { name: 'Kavya Sharma',    email: 'kavya.sharma@bits.ac.in',     course: 'CS312', attendance: 88, grade: 74, risk: 'low',    flag: 'Slight grade dip — monitoring',                                 suggestion: 'Send encouragement + assignment reminder' },
  { name: 'Rohan Das',       email: 'rohan.das@bits.ac.in',        course: 'CS491', attendance: 100, grade: 92, risk: 'none', flag: '',                                                               suggestion: '' },
];

const RISK_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  high:   { label: 'High Risk', color: '#EF4444', bg: '#FEF2F2', border: '#EF4444' },
  medium: { label: 'Watch',     color: '#F59E0B', bg: '#FFFBEB', border: '#F59E0B' },
  low:    { label: 'Slight',    color: '#6366F1', bg: '#EEF2FF', border: '#6366F1' },
  none:   { label: 'On Track',  color: '#22C55E', bg: '#F0FDF4', border: '#22C55E' },
};

const MEET_LINKS = ['https://meet.google.com/xkb-mnpq-rtz', 'https://meet.google.com/pqr-stuv-wxy', 'https://meet.google.com/abc-defg-hij'];

export default function TeacherMonitorPage() {
  const router = useRouter();
  const [students, setStudents] = useState(STUDENTS);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  useEffect(() => {
    import('@/lib/supabase').then(({ getSupabaseClient }) => {
      const sb = getSupabaseClient();
      sb.from('profiles')
        .select('id, name, email, year, major')
        .eq('role', 'student')
        .limit(100)
        .then(({ data }) => {
          if (data && data.length > 0) {
            setStudents(data.map((p, i) => ({
              name:       p.name  ?? 'Student',
              email:      p.email ?? '',
              course:     `CS${401 + (i % 5) * 10}`,
              attendance: 85,
              grade:      78,
              risk:       'low' as const,
              flag:       '',
              suggestion: '',
            })));
          }
        }, () => {});
    }, () => {});
  }, []);
  const [copiedMeet, setCopiedMeet] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSent, setBulkSent] = useState(false);

  const atRisk = students.filter(s => s.risk === 'high' || s.risk === 'medium');

  function copyMeetLink(name: string) {
    const link = MEET_LINKS[Math.floor(Math.random() * MEET_LINKS.length)];
    navigator.clipboard.writeText(link).catch(() => {});
    setCopiedMeet(name);
    setTimeout(() => setCopiedMeet(null), 2000);
  }

  function openCompose(student: (typeof STUDENTS)[number]) {
    router.push(`/teacher/send-mail?to=${encodeURIComponent(student.email)}`);
  }

  function handleBulkSend() {
    setBulkSent(true);
    setTimeout(() => { setBulkSent(false); setBulkOpen(false); }, 1800);
  }

  return (
    <AppLayout role="teacher">
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917] flex items-center gap-2">
              <Eye size={18} className="text-[#5B4EFF]" /> Student Monitor
            </h1>
            <p className="text-xs text-[#9B9994] mt-0.5">AI-detected early warning signals across all your classes</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#22C55E] bg-[#F0FDF4] border border-[#22C55E]/20 px-3 py-1.5 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
              Monitor Agent running
            </div>
            <Dialog.Root open={bulkOpen} onOpenChange={setBulkOpen}>
              <Dialog.Trigger asChild>
                <button className="flex items-center gap-2 text-xs font-semibold bg-[#EF4444] text-white px-3 py-2 rounded-xl hover:bg-[#DC2626] transition-colors">
                  <Users size={12} /> Bulk Intervene ({atRisk.length})
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
                <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-md p-6 animate-in fade-in slide-in-from-bottom-4">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <Dialog.Title className="text-base font-bold text-[#1A1917]">Bulk Intervention Email</Dialog.Title>
                      <Dialog.Description className="text-xs text-[#9B9994] mt-0.5">
                        Sending to {atRisk.length} at-risk students: {atRisk.map(s => s.name.split(' ')[0]).join(', ')}
                      </Dialog.Description>
                    </div>
                    <Dialog.Close asChild>
                      <button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16} /></button>
                    </Dialog.Close>
                  </div>
                  <div className="bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 flex gap-2 mb-4">
                    <Zap size={11} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-[#4A4845] leading-relaxed">Monitor Agent has pre-drafted a personalised check-in message for each student based on their specific risk signals.</p>
                  </div>
                  <div className="flex flex-col gap-2 mb-5">
                    {atRisk.map(s => {
                      const cfg = RISK_CONFIG[s.risk];
                      return (
                        <div key={s.name} className="flex items-center gap-3 px-3 py-2.5 border border-[#E8E5DF] rounded-xl">
                          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#5B4EFF]/20 to-[#A855F7]/20 flex items-center justify-center text-xs font-bold text-[#5B4EFF] flex-shrink-0">
                            {s.name.charAt(0)}
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-[#1A1917]">{s.name}</p>
                            <p className="text-[10px] text-[#9B9994] truncate">{s.flag}</p>
                          </div>
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ color: cfg.color, backgroundColor: cfg.bg }}>{cfg.label}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Dialog.Close asChild>
                      <button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED] transition-colors">Cancel</button>
                    </Dialog.Close>
                    <button
                      onClick={handleBulkSend}
                      className={`flex-1 flex items-center justify-center gap-2 text-xs font-semibold py-2.5 rounded-xl transition-colors ${
                        bulkSent ? 'bg-[#22C55E] text-white' : 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
                      }`}
                    >
                      {bulkSent ? <><CheckCircle size={13} /> Sent!</> : <><Mail size={13} /> Send All</>}
                    </button>
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>

        {/* Risk summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {[
            { label: 'High Risk', val: students.filter(s => s.risk === 'high').length,   color: '#EF4444', bg: '#FEF2F2' },
            { label: 'Watch',     val: students.filter(s => s.risk === 'medium').length, color: '#F59E0B', bg: '#FFFBEB' },
            { label: 'Slight',    val: students.filter(s => s.risk === 'low').length,    color: '#6366F1', bg: '#EEF2FF' },
            { label: 'On Track',  val: students.filter(s => s.risk === 'none').length,   color: '#22C55E', bg: '#F0FDF4' },
          ].map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-3 flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0" style={{ color: s.color, backgroundColor: s.bg }}>{s.val}</div>
              <p className="text-[11px] font-medium text-[#4A4845]">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Student table */}
        <div className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden mb-4">
          <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2.5 border-b border-[#F3F1ED] bg-[#FAFAF8] text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider">
            <p className="col-span-2">Student</p>
            <p className="col-span-1">Course</p>
            <p className="col-span-1 text-center">Attend.</p>
            <p className="col-span-1 text-center">Grade</p>
            <p className="col-span-3">Risk Flag</p>
            <p className="col-span-2 text-center">Status</p>
            <p className="col-span-2 text-center">Actions</p>
          </div>
          {students.map(student => {
            const cfg = RISK_CONFIG[student.risk];
            const expanded = expandedRow === student.name;
            return (
              <div key={student.name} className="border-b border-[#F3F1ED] last:border-0">
                <div className="grid grid-cols-12 gap-3 px-4 py-3 items-center hover:bg-[#FAFAF8] transition-colors">
                  <div className="col-span-2 flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#5B4EFF]/20 to-[#A855F7]/20 flex items-center justify-center text-xs font-bold text-[#5B4EFF] flex-shrink-0">
                      {student.name.charAt(0)}
                    </div>
                    <p className="text-xs font-semibold text-[#1A1917] truncate">{student.name}</p>
                  </div>
                  <p className="col-span-1 text-[11px] text-[#9B9994]">{student.course}</p>
                  <div className="col-span-1 flex justify-center">
                    <span className={`text-[10px] font-semibold ${student.attendance < 70 ? 'text-[#EF4444]' : student.attendance < 80 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                      {student.attendance}%
                    </span>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <span className={`text-[10px] font-semibold ${student.grade < 65 ? 'text-[#EF4444]' : student.grade < 75 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                      {student.grade}%
                    </span>
                  </div>
                  <div className="col-span-3">
                    {student.flag ? (
                      <div className="flex items-start gap-1.5">
                        <AlertCircle size={10} style={{ color: cfg.color, flexShrink: 0, marginTop: 1 }} />
                        <p className="text-[10px] text-[#4A4845] leading-snug line-clamp-2">{student.flag}</p>
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#22C55E]">No flags</span>
                    )}
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border" style={{ color: cfg.color, backgroundColor: cfg.bg, borderColor: `${cfg.border}30` }}>
                      {cfg.label}
                    </span>
                  </div>
                  {/* Quick actions */}
                  <div className="col-span-2 flex items-center gap-1.5 justify-center">
                    <button
                      onClick={() => openCompose(student)}
                      title="Send Email"
                      className="flex items-center gap-1 text-[10px] font-semibold text-[#5B4EFF] bg-[#EEF2FF] hover:bg-[#5B4EFF] hover:text-white px-2 py-1.5 rounded-lg transition-colors"
                    >
                      <Mail size={10} /> Email
                    </button>
                    <button
                      onClick={() => copyMeetLink(student.name)}
                      title="Copy Meet Link"
                      className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1.5 rounded-lg transition-colors ${
                        copiedMeet === student.name
                          ? 'bg-[#22C55E] text-white'
                          : 'text-[#0EA5E9] bg-[#E0F2FE] hover:bg-[#0EA5E9] hover:text-white'
                      }`}
                    >
                      {copiedMeet === student.name ? <><CheckCircle size={10} /></> : <><Video size={10} /> Meet</>}
                    </button>
                    {student.suggestion && (
                      <button
                        onClick={() => setExpandedRow(expanded ? null : student.name)}
                        title="Agent suggestion"
                        className="text-[#5B4EFF] hover:text-[#4840D4]"
                      >
                        {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                  </div>
                </div>
                {/* Expandable agent suggestion */}
                {expanded && student.suggestion && (
                  <div className="mx-4 mb-3 px-3 py-2.5 bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl flex gap-2">
                    <Zap size={11} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-[#4A4845] leading-relaxed">
                      <strong>Monitor Agent suggests:</strong> {student.suggestion}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Agent insight */}
        <div className="bg-[#5B4EFF]/5 border border-[#5B4EFF]/20 rounded-xl p-3 flex items-start gap-2">
          <Zap size={12} className="text-[#5B4EFF] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#4A4845] leading-relaxed">
            <strong>Monitor Agent:</strong> Arjun Nair has missed 4 straight classes in CS401 and has an 8-day overdue assignment. A check-in email draft has been placed in your Mail Triage inbox. Use the Email button to send it now, or Bulk Intervene to reach all at-risk students at once.
          </p>
        </div>
      </div>
    </AppLayout>
  );
}


