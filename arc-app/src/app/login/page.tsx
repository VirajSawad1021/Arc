'use client';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase';
import { authApi, setToken } from '@/lib/apiClient';

// Sets a cookie readable by middleware for fallback (demo-mode) auth
function setAuthCookie() {
  document.cookie = 'arc_auth=1; path=/; max-age=604800; samesite=lax';
}

const ROLES = [
  { id: 'student',   emoji: '🎓',  label: 'Student',     desc: 'Planners, agents, campus orbit' },
  { id: 'teacher',   emoji: '👩‍🏫', label: 'Teacher',     desc: 'Class management, mail triage' },
  { id: 'club',      emoji: '🏛️',  label: 'Club Leader', desc: 'Events, members, orbit' },
  { id: 'alumni',    emoji: '🌐',  label: 'Alumni',       desc: 'Mentoring, career sharing' },
  { id: 'recruiter', emoji: '💼',  label: 'Recruiter',    desc: 'Browse talent, post roles' },
  { id: 'mentor',    emoji: '🧭',  label: 'Mentor',       desc: 'Guide mentees, sessions' },
];

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAF8]" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect') ?? '/dashboard';
  const [role, setRole] = useState('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const loginEmail = email || `${role}@arc.ai`;
    const loginPassword = password || 'password123';
    try {
      // ── Supabase Auth (when configured) ──────────────────────────────────
      const supabase = createClient();
      const { data: sbData, error: sbError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });

      if (!sbError && sbData.session) {
        // Supabase session cookies are set automatically by @supabase/ssr
        localStorage.setItem('arc_user', JSON.stringify({
          id: sbData.user.id,
          email: sbData.user.email,
          name: sbData.user.user_metadata?.name ?? sbData.user.email,
          role: sbData.user.user_metadata?.role ?? role,
        }));
        setAuthCookie();
        router.push(redirectTo);
        return;
      }

      // ── Fallback: in-memory API route (demo mode) ─────────────────────────
      const res = await authApi.login(loginEmail, loginPassword);
      if (res.success && res.data) {
        setToken(res.data.token);
        localStorage.setItem('arc_user', JSON.stringify(res.data.user));
        setAuthCookie();
        router.push(redirectTo);
      } else {
        setError(res.error ?? 'Login failed');
      }
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex">
      {/* Left: branding */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-[#1A1917] via-[#2A2825] to-[#1A1917] flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
            <Sparkles size={18} className="text-white" />
          </div>
          <span className="text-white font-bold text-xl">ARC</span>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Your campus life,<br />supercharged by AI.
          </h1>
          <p className="text-[#9B9994] text-base leading-relaxed max-w-sm">
            8 specialized agents work around the clock — managing your schedule, surfacing opportunities, optimizing your study patterns, and connecting you to the right people.
          </p>
          <div className="flex flex-col gap-3 mt-8">
            {['📅 Daily planner synced with your deadlines', '🔬 Opportunity matching powered by your profile', '🧠 Cognitive fingerprint for smarter learning'].map(item => (
              <div key={item} className="flex items-center gap-2 text-[#6B6860] text-sm">{item}</div>
            ))}
          </div>
        </div>
        <p className="text-[#4A4845] text-xs">© 2025 ARC · Multi-Agent Academic Platform</p>
      </div>

      {/* Right: form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
              <Sparkles size={14} className="text-white" />
            </div>
            <span className="font-bold text-lg text-[#1A1917]">ARC</span>
          </div>

          <h2 className="text-2xl font-bold text-[#1A1917] mb-1">Welcome back</h2>
          <p className="text-sm text-[#9B9994] mb-6">Sign in to your ARC workspace</p>

          {/* Role selector */}
          <div className="grid grid-cols-3 gap-2 mb-6">
            {ROLES.map(r => (
              <button
                key={r.id}
                onClick={() => setRole(r.id)}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${role === r.id ? 'border-[#5B4EFF] bg-[#5B4EFF]/5' : 'border-[#E8E5DF] hover:border-[#D4D0C8]'}`}
              >
                <span className="text-lg">{r.emoji}</span>
                <span className={`text-[11px] font-semibold ${role === r.id ? 'text-[#5B4EFF]' : 'text-[#6B6860]'}`}>{r.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {error && <p className="text-xs text-[#EF4444] bg-[#FEE2E2] border border-[#EF4444]/20 px-3 py-2 rounded-xl">{error}</p>}
            <div>
              <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@bits-pilani.ac.in"
                className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 pr-10 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9994]">
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors shadow-sm mt-1 disabled:opacity-60"
            >
              {loading ? 'Signing in…' : 'Sign in to ARC'}
            </button>
          </form>

          <div className="flex items-center justify-between mt-5">
            <p className="text-xs text-[#9B9994]">
              Don't have an account?{' '}
              <Link href="/signup" className="text-[#5B4EFF] font-semibold hover:underline">Create one</Link>
            </p>
            <Link href="/forgot-password" className="text-xs text-[#9B9994] hover:text-[#5B4EFF] transition-colors">
              Forgot password?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
