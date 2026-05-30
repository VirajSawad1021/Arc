import Link from 'next/link';
import { Sparkles, Home, Search } from 'lucide-react';

/**
 * Custom 404 page — shown for any route that doesn't match.
 * This is a Server Component (no 'use client' needed).
 */
export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center px-6">
      {/* Logo */}
      <div className="flex items-center gap-2 mb-12">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
          <Sparkles size={15} className="text-white" />
        </div>
        <span className="font-bold text-lg text-[#1A1917]">ARC</span>
      </div>

      {/* 404 number */}
      <p className="text-8xl font-black text-[#E8E5DF] select-none leading-none mb-4">404</p>

      <h1 className="text-2xl font-bold text-[#1A1917] mb-2">Page not found</h1>
      <p className="text-sm text-[#9B9994] text-center max-w-sm mb-8 leading-relaxed">
        Your agents looked everywhere but couldn&apos;t find this page. It may have moved or the URL is incorrect.
      </p>

      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-5 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors"
        >
          <Home size={14} />
          Back to Dashboard
        </Link>
        <Link
          href="/agents"
          className="flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E8E5DF] text-[#1A1917] rounded-xl text-sm font-semibold hover:bg-[#F8F7F4] transition-colors"
        >
          <Search size={14} />
          Ask an Agent
        </Link>
      </div>

      {/* Helpful links */}
      <div className="mt-12 flex flex-wrap gap-4 justify-center text-xs text-[#9B9994]">
        {[
          { label: 'Daily Planner', href: '/flow/daily-planner' },
          { label: 'Campus Orbit', href: '/campus-orbit' },
          { label: 'ARC Match', href: '/arc-match' },
          { label: 'Settings', href: '/settings' },
        ].map(({ label, href }) => (
          <Link key={href} href={href} className="hover:text-[#5B4EFF] transition-colors">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
