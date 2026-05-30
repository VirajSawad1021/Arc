'use client';
import { useState } from 'react';
import { CheckCircle2, Briefcase, Clock, Tag, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';

const TYPES = ['Internship', 'Research Role', 'Fellowship', 'Full-Time', 'Part-Time', 'Volunteer', 'Hackathon', 'Scholarship'];
const SKILLS = ['Python', 'ML', 'React', 'Go', 'Systems', 'NLP', 'Research', 'Design', 'Data', 'CV'];

export default function RecruiterPostPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('Internship');
  const [deadline, setDeadline] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [stipend, setStipend] = useState('');
  const [location, setLocation] = useState('');
  const [posted, setPosted] = useState(false);

  const toggleSkill = (s: string) =>
    setSkills(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const handlePost = async () => {
    if (!title.trim() || !description.trim()) return;
    try {
      await fetch('/api/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, type, deadline, skills, stipend, location }),
      });
    } catch { /* continue */ }
    setPosted(true);
  };

  if (posted) {
    return (
      <AppLayout role="recruiter">
        <div className="min-h-full flex items-center justify-center p-6">
          <div className="text-center max-w-sm">
            <div className="w-16 h-16 rounded-full bg-[#F0FDF4] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={32} className="text-[#22C55E]" />
            </div>
            <h2 className="text-xl font-bold text-[#1A1917] mb-2">Opportunity Posted!</h2>
            <p className="text-sm text-[#6B6860] mb-6">
              <strong>{title}</strong> is now live and being matched against student profiles across 18+ universities via ARC MATCH.
            </p>
            <div className="flex flex-col gap-3">
              <Link href="/recruiter/dashboard" className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5B4EFF] hover:bg-[#4B3EEF] text-center transition-all">
                Back to Dashboard
              </Link>
              <button onClick={() => setPosted(false)} className="w-full py-2.5 rounded-xl text-sm font-semibold text-[#6B6860] border border-[#E8E5DF] hover:bg-[#F3F1ED] transition-all">
                Post Another
              </button>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout role="recruiter">
      <div className="p-6 max-w-xl">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/recruiter/dashboard" className="text-[#9B9994] hover:text-[#6B6860] transition-colors">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Post an Opportunity</h1>
            <p className="text-sm text-[#9B9994]">It will be matched against 45K+ student profiles instantly</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-sm p-6 flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Title *</label>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. ML Research Intern — Summer 2026" className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#5B4EFF]/50 focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all" />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Type</label>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(t => (
                <button key={t} onClick={() => setType(t)} className={`px-3 py-1.5 rounded-lg text-xs border transition-all ${type === t ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/30'}`}>{t}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 block">Description *</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} placeholder="Describe the role, responsibilities, and ideal candidate…" className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#5B4EFF]/50 focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all resize-none" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center gap-1 block"><Clock size={10} /> Application Deadline</label>
              <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm text-[#6B6860] outline-none focus:border-[#5B4EFF]/50 transition-all" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center gap-1 block"><Briefcase size={10} /> Stipend / Compensation</label>
              <input value={stipend} onChange={e => setStipend(e.target.value)} placeholder="e.g. ₹60,000/mo or Unpaid" className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#5B4EFF]/50 transition-all" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center gap-1 block"><Tag size={10} /> Required Skills</label>
            <div className="flex flex-wrap gap-2">
              {SKILLS.map(s => (
                <button key={s} onClick={() => toggleSkill(s)} className={`px-2.5 py-1 rounded-lg text-xs border transition-all ${skills.includes(s) ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/30'}`}>{s}</button>
              ))}
            </div>
          </div>

          <button
            onClick={handlePost}
            disabled={!title.trim() || !description.trim()}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#5B4EFF] hover:bg-[#4B3EEF] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            Post Opportunity & Start Matching
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
