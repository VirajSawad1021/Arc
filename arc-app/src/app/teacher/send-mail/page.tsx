'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Mail, Video, Users, ChevronDown, Send, Sparkles, Check, X, Plus, Link2 } from 'lucide-react';

const CLASSES = [
  { id: 'cs401', code: 'CS401', name: 'Advanced Machine Learning', students: 68 },
  { id: 'cs312', code: 'CS312', name: 'Data Structures & Algorithms', students: 120 },
  { id: 'cs491', code: 'CS491', name: 'Research Methods in CS', students: 22 },
];

const TEMPLATE_DRAFTS = [
  {
    id: 't1', label: 'Assignment reminder',
    subject: 'Reminder: Assignment 3 due this Friday',
    body: `Dear Students,

This is a reminder that Assignment 3 is due this Friday by 11:59 PM via the course portal.

Please ensure you have reviewed the rubric and submission guidelines posted on Classroom. Late submissions will incur a 10% deduction per day.

If you have any questions, please visit office hours (Thu, 11 AM – 12 PM, Faculty Room 2B) or reply to this email.

Best regards,
Dr. Sharma`,
  },
  {
    id: 't2', label: 'Class cancellation notice',
    subject: 'Class Cancellation Notice — [Date]',
    body: `Dear Students,

Please note that the class scheduled for [Date] at [Time] has been cancelled due to [reason].

A make-up class will be held on [Make-up Date]. Attendance at the make-up session is mandatory.

The recorded lecture for the corresponding topic will be uploaded to the course portal by end of day.

Apologies for the inconvenience.

Best,
Dr. Sharma`,
  },
  {
    id: 't3', label: 'Meeting invitation',
    subject: 'Meeting Invitation — [Topic]',
    body: `Dear [Name/Team],

I would like to schedule a meeting to discuss [topic].

Please find the Google Meet link below:
[MEET_LINK]

Date: [Date]
Time: [Time]

Please confirm your availability by replying to this email.

Looking forward to our discussion.

Best regards,
Dr. Sharma`,
  },
];

const MEET_LINKS = [
  'https://meet.google.com/xkb-mnpq-rtz',
  'https://meet.google.com/abc-defg-hij',
  'https://meet.google.com/pqr-stuv-wxy',
];

export default function SendMailPage() {
  const [recipientType, setRecipientType] = useState<'class' | 'individual' | 'custom'>('class');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(['cs401']);
  const [customRecipients, setCustomRecipients] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [meetLink, setMeetLink] = useState('');
  const [sent, setSent] = useState(false);
  const [generating, setGenerating] = useState(false);

  function toggleClass(id: string) {
    setSelectedClassIds(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  }

  function applyTemplate(t: typeof TEMPLATE_DRAFTS[0]) {
    setSubject(t.subject);
    setBody(t.body);
  }

  async function generateMeetLink() {
    setGenerating(true);
    await new Promise(r => setTimeout(r, 900));
    const link = MEET_LINKS[Math.floor(Math.random() * MEET_LINKS.length)];
    setMeetLink(link);
    setBody(prev => prev.includes('[MEET_LINK]') ? prev.replace('[MEET_LINK]', link) : `${prev}\n\nGoogle Meet: ${link}`);
    setGenerating(false);
  }

  async function handleSend() {
    if (!subject.trim() || !body.trim()) return;
    // Build recipient list: if class mode, use the classes' email domains; otherwise individual/custom
    const recipients: string[] = recipientType === 'custom'
      ? customRecipients.split(',').map(r => r.trim()).filter(Boolean)
      : recipientType === 'class'
      ? CLASSES.filter(c => selectedClassIds.includes(c.id)).map(c => `class-${c.code}@arc.local`)
      : ['student@arc.local'];
    try {
      await fetch('/api/integrations/gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to:      recipients.join(', '),
          subject,
          body,
        }),
      });
    } catch {}
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setSubject(''); setBody(''); setMeetLink('');
    }, 2500);
  }

  const totalRecipients = recipientType === 'class'
    ? CLASSES.filter(c => selectedClassIds.includes(c.id)).reduce((s, c) => s + c.students, 0)
    : recipientType === 'custom'
    ? customRecipients.split(',').filter(r => r.trim()).length
    : 1;

  return (
    <AppLayout role="teacher">
      <div className="h-full overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8E5DF] bg-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-[#1A1917] flex items-center gap-2">
                <Mail size={18} className="text-[#5B4EFF]" /> Send Mail
              </h1>
              <p className="text-xs text-[#9B9994] mt-0.5">Compose and send emails to classes or individual students</p>
            </div>
            <div className="flex items-center gap-2">
              {meetLink && (
                <div className="flex items-center gap-1.5 text-[11px] text-[#22C55E] bg-[#F0FDF4] border border-[#22C55E]/20 px-3 py-1.5 rounded-full">
                  <Link2 size={11} /> Meet link ready
                </div>
              )}
              <button
                onClick={generateMeetLink}
                disabled={generating}
                className="flex items-center gap-1.5 text-xs font-semibold border border-[#0EA5E9] text-[#0EA5E9] px-3 py-2 rounded-xl hover:bg-[#0EA5E9]/8 transition-colors disabled:opacity-50"
              >
                <Video size={12} /> {generating ? 'Generating…' : 'Send Meet Link'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 px-6 py-5">
          {/* Composer */}
          <div className="flex flex-col gap-4">
            {/* Recipient type */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#4A4845] mb-3">Recipients</p>
              <div className="flex gap-2 mb-4">
                {([['class', 'Entire Class'], ['individual', 'Individual Student'], ['custom', 'Custom List']] as const).map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setRecipientType(val)}
                    className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-colors ${
                      recipientType === val ? 'border-[#5B4EFF] text-[#5B4EFF] bg-[#EEF2FF]' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {recipientType === 'class' && (
                <div className="flex flex-col gap-2">
                  {CLASSES.map(cls => (
                    <button
                      key={cls.id}
                      onClick={() => toggleClass(cls.id)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                        selectedClassIds.includes(cls.id) ? 'border-[#5B4EFF] bg-[#EEF2FF]/50' : 'border-[#E8E5DF] hover:border-[#5B4EFF]/30 bg-[#FAFAF8]'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${selectedClassIds.includes(cls.id) ? 'border-[#5B4EFF] bg-[#5B4EFF]' : 'border-[#D4D0C8]'}`}>
                        {selectedClassIds.includes(cls.id) && <Check size={11} className="text-white" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-[#1A1917]">{cls.name}</p>
                        <p className="text-[10px] text-[#9B9994]">{cls.code} · {cls.students} students</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {recipientType === 'individual' && (
                <input
                  placeholder="Search student name or roll number..."
                  className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
                />
              )}

              {recipientType === 'custom' && (
                <div>
                  <p className="text-[10px] text-[#9B9994] mb-1.5">Comma-separated email addresses</p>
                  <textarea
                    value={customRecipients}
                    onChange={e => setCustomRecipients(e.target.value)}
                    rows={2}
                    placeholder="student1@bits.ac.in, student2@bits.ac.in, ..."
                    className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none"
                  />
                </div>
              )}

              {totalRecipients > 0 && (
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#5B4EFF] font-medium">
                  <Users size={12} /> Sending to {totalRecipients} recipient{totalRecipients !== 1 ? 's' : ''}
                </div>
              )}
            </div>

            {/* Compose area */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4 flex flex-col gap-3">
              <div>
                <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Subject</p>
                <input
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Email subject"
                  className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
                />
              </div>

              {meetLink && (
                <div className="flex items-center gap-2 bg-[#0EA5E9]/8 border border-[#0EA5E9]/20 rounded-xl px-3 py-2">
                  <Video size={12} className="text-[#0EA5E9] flex-shrink-0" />
                  <span className="text-[11px] text-[#0EA5E9] font-mono">{meetLink}</span>
                  <button onClick={() => setMeetLink('')} className="ml-auto text-[#9B9994] hover:text-[#EF4444]"><X size={12} /></button>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Message</p>
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  rows={12}
                  placeholder="Compose your email..."
                  className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none font-mono leading-relaxed"
                />
                <p className="text-[10px] text-[#9B9994] mt-1">{body.length} characters</p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="text-[11px] text-[#9B9994]">Mail Agent will log delivery status and track open rates</p>
                <button
                  onClick={handleSend}
                  disabled={!subject.trim() || !body.trim() || sent}
                  className={`flex items-center gap-2 text-sm font-semibold px-5 py-2 rounded-xl transition-all ${
                    sent ? 'bg-[#22C55E] text-white' : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {sent ? <><Check size={14} /> Sent!</> : <><Send size={14} /> Send Email</>}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Templates + agent drafts */}
          <div className="flex flex-col gap-4">
            {/* AI draft templates */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={13} className="text-[#5B4EFF]" />
                <p className="text-xs font-semibold text-[#1A1917]">Agent-Generated Templates</p>
              </div>
              <div className="flex flex-col gap-2">
                {TEMPLATE_DRAFTS.map(t => (
                  <button
                    key={t.id}
                    onClick={() => applyTemplate(t)}
                    className="text-left px-3 py-2.5 rounded-xl border border-[#E8E5DF] hover:border-[#5B4EFF]/40 hover:bg-[#EEF2FF]/30 transition-colors group"
                  >
                    <p className="text-xs font-semibold text-[#1A1917] group-hover:text-[#5B4EFF] transition-colors">{t.label}</p>
                    <p className="text-[10px] text-[#9B9994] mt-0.5 truncate">{t.subject}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Meet link generator info */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Video size={13} className="text-[#0EA5E9]" />
                <p className="text-xs font-semibold text-[#1A1917]">Google Meet Integration</p>
              </div>
              <p className="text-[11px] text-[#6B6860] leading-relaxed mb-3">
                Click "Send Meet Link" to auto-generate a Google Meet URL. It will be inserted into your message and sent to all recipients.
              </p>
              <button
                onClick={generateMeetLink}
                disabled={generating || !!meetLink}
                className="w-full flex items-center justify-center gap-2 text-xs font-semibold px-3 py-2 rounded-xl border border-[#0EA5E9] text-[#0EA5E9] hover:bg-[#0EA5E9]/8 disabled:opacity-40 transition-colors"
              >
                <Video size={12} />
                {meetLink ? 'Link Generated ✓' : generating ? 'Generating…' : 'Generate Meet Link'}
              </button>
            </div>

            {/* Recent sent */}
            <div className="bg-white border border-[#E8E5DF] rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#1A1917] mb-3">Recently Sent</p>
              <div className="flex flex-col gap-2">
                {[
                  { subject: 'Mid-semester grades released', to: 'CS401 (68)', time: '2h ago' },
                  { subject: 'Assignment 2 feedback posted', to: 'CS312 (120)', time: '1d ago' },
                  { subject: 'Guest lecture: RSVP by Friday', to: 'CS491 (22)', time: '3d ago' },
                ].map((m, i) => (
                  <div key={i} className="flex flex-col gap-0.5 px-2 py-2 rounded-lg hover:bg-[#F3F1ED] transition-colors">
                    <p className="text-[11px] font-semibold text-[#1A1917] truncate">{m.subject}</p>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-[#9B9994]">To: {m.to}</p>
                      <p className="text-[10px] text-[#D4D0C8]">{m.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
