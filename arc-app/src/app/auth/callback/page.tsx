'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your account…');

  useEffect(() => {
    const code = searchParams.get('code');
    const errorParam = searchParams.get('error');
    const errorDesc = searchParams.get('error_description');

    if (errorParam) {
      setStatus('error');
      setMessage(errorDesc ?? 'Authentication failed. Please try again.');
      setTimeout(() => router.replace(`/login?error=${encodeURIComponent(errorParam)}`), 2500);
      return;
    }

    if (!code) {
      // Maybe Supabase sent us a fragment-based session — try getting session directly
      import('@/lib/supabase').then(({ getSupabaseClient }) => {
        const supabase = getSupabaseClient();
        supabase.auth.getSession().then(({ data }) => {
          if (data.session) {
            document.cookie = `arc_auth=${data.session.access_token}; path=/; max-age=${60 * 60 * 24 * 7}`;
            setStatus('success');
            setMessage('Signed in! Redirecting to your dashboard…');
            setTimeout(() => router.replace('/dashboard'), 1000);
          } else {
            setStatus('error');
            setMessage('Invalid or expired link. Please sign in again.');
            setTimeout(() => router.replace('/login?error=invalid_link'), 2500);
          }
        });
      });
      return;
    }

    // Exchange code for session (PKCE flow)
    import('@/lib/supabase').then(({ getSupabaseClient }) => {
      const supabase = getSupabaseClient();
      supabase.auth.exchangeCodeForSession(code).then(({ data, error }) => {
        if (error || !data.session) {
          setStatus('error');
          setMessage(error?.message ?? 'Verification failed. Please request a new link.');
          setTimeout(() => router.replace('/login?error=invalid_link'), 2500);
          return;
        }

        // Persist auth cookie for middleware
        document.cookie = `arc_auth=${data.session.access_token}; path=/; max-age=${60 * 60 * 24 * 7}`;

        setStatus('success');
        setMessage('Email verified! Redirecting to your dashboard…');
        setTimeout(() => router.replace('/dashboard'), 1000);
      });
    });
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#F3F1ED] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-sm p-8 max-w-sm w-full text-center">
        {/* ARC logo */}
        <div className="w-10 h-10 rounded-xl bg-[#5B4EFF] flex items-center justify-center mx-auto mb-5">
          <span className="text-white font-bold text-base">K</span>
        </div>

        {status === 'loading' && (
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-[#5B4EFF] border-t-transparent animate-spin" />
            <p className="text-sm text-[#6B6860] mt-1">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#F0FDF4] flex items-center justify-center">
              <span className="text-2xl">✅</span>
            </div>
            <p className="text-sm font-medium text-[#16A34A]">{message}</p>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FEF2F2] flex items-center justify-center">
              <span className="text-2xl">❌</span>
            </div>
            <p className="text-sm font-medium text-[#EF4444]">{message}</p>
            <p className="text-xs text-[#9B9994]">Redirecting to login…</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#F3F1ED] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#5B4EFF] border-t-transparent animate-spin" />
      </div>
    }>
      <AuthCallbackInner />
    </Suspense>
  );
}
