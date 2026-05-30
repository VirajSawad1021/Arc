'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Sparkles, Eye, EyeOff, CheckCircle2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase';

function StrengthBar({ password }: { password: string }) {
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const score = checks.filter(Boolean).length;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['', '#EF4444', '#F59E0B', '#3B82F6', '#22C55E'];
  if (!password) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4].map(i => (
          <div
            key={i}
            className="flex-1 h-1 rounded-full transition-all"
            style={{ backgroundColor: i <= score ? colors[score] : '#E8E5DF' }}
          />
        ))}
      </div>
      <p className="text-[10px]" style={{ color: colors[score] }}>
        {labels[score]}
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [hasSession, setHasSession] = useState(false);

  // Supabase embeds the recovery token in the URL hash — exchange it
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setHasSession(true);
    });
    // Listen for the PASSWORD_RECOVERY event (Supabase sets this after redirect)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') setHasSession(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: sbError } = await supabase.auth.updateUser({ password });
      if (sbError) { setError(sbError.message); return; }
      setDone(true);
      // Auto-redirect after 3 seconds
      setTimeout(() => router.push('/dashboard'), 3000);
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
            <Sparkles size={14} className="text-white" />
          </div>
          <span className="font-bold text-lg text-[#1A1917]">ARC</span>
        </div>

        {done ? (
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-[#DCFCE7] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} className="text-[#22C55E]" />
            </div>
            <h2 className="text-xl font-bold text-[#1A1917] mb-2">Password updated!</h2>
            <p className="text-sm text-[#6B6860] mb-6">
              Your password has been reset successfully. Redirecting to dashboard…
            </p>
            <Link href="/dashboard" className="text-sm font-semibold text-[#5B4EFF] hover:underline">
              Go to dashboard now
            </Link>
          </div>
        ) : !hasSession ? (
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-[#FEF3C7] flex items-center justify-center mx-auto mb-4">
              <ShieldCheck size={28} className="text-[#F59E0B]" />
            </div>
            <h2 className="text-xl font-bold text-[#1A1917] mb-2">Link expired or invalid</h2>
            <p className="text-sm text-[#6B6860] mb-6">
              This reset link is no longer valid. Please request a new one.
            </p>
            <Link
              href="/forgot-password"
              className="inline-block px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors"
            >
              Request new link
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF0FF] flex items-center justify-center mb-5">
              <ShieldCheck size={22} className="text-[#5B4EFF]" />
            </div>
            <h2 className="text-2xl font-bold text-[#1A1917] mb-1">Set new password</h2>
            <p className="text-sm text-[#9B9994] mb-6">
              Choose a strong password for your ARC account.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {error && (
                <p className="text-xs text-[#EF4444] bg-[#FEE2E2] border border-[#EF4444]/20 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">New password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoFocus
                    className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 pr-10 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9994]">
                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <StrengthBar password={password} />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Confirm password</label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 pr-10 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                  />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9994]">
                    {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {confirm && password !== confirm && (
                  <p className="text-[10px] text-[#EF4444] mt-1">Passwords do not match</p>
                )}
                {confirm && password === confirm && confirm.length > 0 && (
                  <p className="text-[10px] text-[#22C55E] mt-1 flex items-center gap-1">
                    <CheckCircle2 size={10} /> Passwords match
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || password !== confirm || password.length < 8}
                className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors shadow-sm mt-1 disabled:opacity-60"
              >
                {loading ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
