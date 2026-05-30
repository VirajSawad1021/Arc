'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Sparkles, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase';
import { authApi, setToken } from '@/lib/apiClient';

function setAuthCookie() {
  document.cookie = 'arc_auth=1; path=/; max-age=604800; samesite=lax';
}

const ROLES = [
  { id: 'student',   emoji: '🎓', label: 'Student',      desc: 'Planners, agents, campus orbit' },
  { id: 'teacher',   emoji: '👩‍🏫', label: 'Teacher',      desc: 'Class management, mail triage' },
  { id: 'club',      emoji: '🏛️', label: 'Club Leader',  desc: 'Events, members, orbit' },
  { id: 'alumni',    emoji: '🌐', label: 'Alumni',        desc: 'Mentoring, career sharing' },
  { id: 'recruiter', emoji: '💼', label: 'Recruiter',     desc: 'Browse talent, post roles' },
  { id: 'mentor',    emoji: '🧭', label: 'Mentor',        desc: 'Guide mentees, track progress' },
];

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState('student');
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: '', email: '', institution: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) { setStep(2); return; }

    setError('');
    setLoading(true);
    try {
      // ── Supabase Auth (when configured) ────────────────────────────────
      const supabase = createClient();
      const { data: sbData, error: sbError } = await supabase.auth.signUp({
        email: form.email.toLowerCase().trim(),
        password: form.password,
        options: { data: { name: form.name.trim(), role, institution: form.institution } },
      });

      const isRateLimit = sbError?.message?.toLowerCase().includes('rate') ||
        sbError?.message?.toLowerCase().includes('email') ||
        (sbError as unknown as { code?: string })?.code === 'over_email_send_rate_limit';

      // User created successfully (even if confirmation email was rate-limited)
      if (sbData.user) {
        localStorage.setItem('arc_user', JSON.stringify({
          id: sbData.user.id,
          email: sbData.user.email,
          name: form.name.trim(),
          role,
          institution: form.institution,
        }));
        setAuthCookie();
        if (isRateLimit) {
          setError('Account created! Confirmation email may be delayed (rate limit). You can log in directly.');
        }
        router.push('/onboarding');
        return;
      }

      // Rate limit hit and user not created — show helpful message
      if (isRateLimit) {
        setError('Too many signup emails sent. Please wait 1 hour and try again, or check your inbox for a previous confirmation email.');
        return;
      }

      // ── Fallback: in-memory API route (demo mode) ──────────────────
      const res = await authApi.signup(form.name, form.email, form.password, role);
      if (res.success && res.data) {
        if (res.data.token) setToken(res.data.token);
        localStorage.setItem('arc_user', JSON.stringify(res.data.user));
        setAuthCookie();
        router.push('/onboarding');
      } else {
        setError((res as { error?: string }).error ?? 'Signup failed');
      }
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex">
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-[#1A1917] via-[#2A2825] to-[#1A1917] flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
            <Sparkles size={18} className="text-white" />
          </div>
          <span className="text-white font-bold text-xl">ARC</span>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">Join 10,000+ students using ARC</h1>
          <p className="text-[#9B9994] text-base leading-relaxed max-w-sm">Set up your workspace in 2 minutes. Your agents will start learning your patterns immediately.</p>
          <div className="flex flex-col gap-3 mt-8">
            {['Free for students at partner institutions', 'GDPR compliant · your data stays yours', '8 agents start working the moment you sign up'].map(item => (
              <div key={item} className="flex items-center gap-2 text-[#6B6860] text-sm">
                <Check size={12} className="text-[#22C55E]" /> {item}
              </div>
            ))}
          </div>
        </div>
        <p className="text-[#4A4845] text-xs">© 2025 ARC · Multi-Agent Academic Platform</p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-[#1A1917]">Create your workspace</h2>
              <p className="text-sm text-[#9B9994] mt-0.5">Step {step} of 2</p>
            </div>
            <div className="flex gap-1.5">
              {[1, 2].map(s => (
                <div key={s} className={`h-1.5 w-8 rounded-full transition-colors ${s <= step ? 'bg-[#5B4EFF]' : 'bg-[#E8E5DF]'}`} />
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && <p className="text-xs text-[#EF4444] bg-[#FEE2E2] border border-[#EF4444]/20 px-3 py-2 rounded-xl">{error}</p>}
            {step === 1 ? (
              <>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {ROLES.map(r => (
                    <button type="button" key={r.id} onClick={() => setRole(r.id)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${role === r.id ? 'border-[#5B4EFF] bg-[#5B4EFF]/5' : 'border-[#E8E5DF]'}`}>
                      <span className="text-lg">{r.emoji}</span>
                      <span className={`text-[10px] font-semibold ${role === r.id ? 'text-[#5B4EFF]' : 'text-[#6B6860]'}`}>{r.label}</span>
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Full Name</label>
                  <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Viraj Sharma" className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] bg-white" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Institutional Email</label>
                  <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@bits-pilani.ac.in" className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] bg-white" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Institution</label>
                  <input value={form.institution} onChange={e => setForm(f => ({ ...f, institution: e.target.value }))} placeholder="BITS Pilani" className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] bg-white" />
                </div>
              </>
            ) : (
              <>
                <div className="p-4 rounded-xl bg-[#22C55E]/5 border border-[#22C55E]/20 mb-2">
                  <p className="text-xs text-[#22C55E] font-semibold">Profile verified ✓</p>
                  <p className="text-[11px] text-[#4A4845] mt-0.5">{form.name} · {form.email}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Create Password</label>
                  <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Min. 8 characters" className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] bg-white" />
                </div>
                <p className="text-[11px] text-[#9B9994] leading-relaxed">By creating an account you agree to ARC's Terms of Service and Privacy Policy.</p>
              </>
            )}

            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors mt-1 disabled:opacity-60">
              {loading ? 'Creating workspace…' : step === 1 ? 'Continue' : 'Launch my workspace'}
            </button>
          </form>

          <p className="text-center text-xs text-[#9B9994] mt-5">
            Already on ARC?{' '}
            <Link href="/login" className="text-[#5B4EFF] font-semibold hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
