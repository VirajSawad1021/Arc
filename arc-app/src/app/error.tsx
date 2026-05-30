'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

/**
 * Next.js App Router error boundary.
 * Catches runtime errors thrown by any route segment and its children.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to console in dev; swap with Sentry/Datadog in production
    console.error('[ARC Error Boundary]', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        {/* Icon */}
        <div className="w-16 h-16 rounded-2xl bg-[#FEE2E2] flex items-center justify-center mx-auto mb-6">
          <AlertTriangle size={28} className="text-[#EF4444]" />
        </div>

        <h1 className="text-2xl font-bold text-[#1A1917] mb-2">Something went wrong</h1>
        <p className="text-sm text-[#9B9994] mb-2 leading-relaxed">
          An unexpected error occurred. Your agents are still running — this page will recover when you retry.
        </p>
        {error?.digest && (
          <p className="text-[11px] text-[#D4D0C8] font-mono mb-6">Error ID: {error.digest}</p>
        )}

        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={reset}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors"
          >
            <RefreshCw size={14} />
            Try again
          </button>
          <Link
            href="/dashboard"
            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E8E5DF] text-[#1A1917] rounded-xl text-sm font-semibold hover:bg-[#F8F7F4] transition-colors"
          >
            <Home size={14} />
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
