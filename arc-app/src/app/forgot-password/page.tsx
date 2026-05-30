'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Sparkles, ArrowLeft, Mail, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError('Please enter your email address'); return; }
    setError('');
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: sbError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/reset-password` },
      );
      const isRateLimit = sbError?.message?.toLowerCase().includes('rate') ||
        (sbError as unknown as { code?: string })?.code === 'over_email_send_rate_limit';
      if (sbError && isRateLimit) {
        setError('Too many password reset emails sent. Supabase limits 2 emails/hour on the free tier. Please wait 1 hour and try again.');
        return;
      }
      if (sbError) {
        // Still show success for other errors to avoid email enumeration
        console.warn('Supabase resetPasswordForEmail:', sbError.message);
      }
      setSent(true);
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

        {sent ? (
          /* ── Success state ──────────────────────────────────────────── */
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-[#DCFCE7] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} className="text-[#22C55E]" />
            </div>
            <h2 className="text-xl font-bold text-[#1A1917] mb-2">Check your inbox</h2>
            <p className="text-sm text-[#6B6860] leading-relaxed mb-1">
              We sent a password reset link to
            </p>
            <p className="text-sm font-semibold text-[#1A1917] mb-6 break-all">{email}</p>
            <p className="text-xs text-[#9B9994] mb-6">
              No email? Check your spam folder or wait a few minutes. Links expire after 1 hour.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B4EFF] hover:underline"
            >
              <ArrowLeft size={14} />
              Back to sign in
            </Link>
          </div>
        ) : (
          /* ── Form state ─────────────────────────────────────────────── */
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF0FF] flex items-center justify-center mb-5">
              <Mail size={22} className="text-[#5B4EFF]" />
            </div>
            <h2 className="text-2xl font-bold text-[#1A1917] mb-1">Forgot password?</h2>
            <p className="text-sm text-[#9B9994] mb-6 leading-relaxed">
              Enter the email you signed up with and we'll send you a reset link.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {error && (
                <p className="text-xs text-[#EF4444] bg-[#FEE2E2] border border-[#EF4444]/20 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@bits-pilani.ac.in"
                  autoFocus
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors shadow-sm disabled:opacity-60"
              >
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>

            <Link
              href="/login"
              className="flex items-center justify-center gap-1.5 text-xs text-[#9B9994] hover:text-[#5B4EFF] transition-colors mt-5"
            >
              <ArrowLeft size={12} />
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
