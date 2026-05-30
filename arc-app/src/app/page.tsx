'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Sparkles, ArrowRight, BookOpen, CalendarDays, Microscope,
  Zap, Compass, Globe, Brain, HeartPulse, Check,
  BarChart3, Users, Shield,
} from 'lucide-react';

const AGENTS = [
  { emoji: '📚', name: 'Study Agent',       desc: 'Plans personalised sessions, flashcards, and spaced-repetition schedules.', color: '#5B4EFF', Icon: BookOpen },
  { emoji: '🗓️', name: 'Flow Agent',         desc: 'Daily planner, Pomodoro, Eisenhower matrix — keeps you in the zone.',       color: '#8B5CF6', Icon: CalendarDays },
  { emoji: '🔬', name: 'Research Agent',     desc: 'Surfaces papers, labs, and faculty connections tuned to your goals.',        color: '#06B6D4', Icon: Microscope },
  { emoji: '⚡', name: 'Skill Agent',        desc: 'Tracks skill gaps and recommends micro-learning paths in real-time.',         color: '#F59E0B', Icon: Zap },
  { emoji: '🔭', name: 'Opportunity Agent',  desc: 'Matches internships, fellowships, and hackathons to your profile.',           color: '#EF4444', Icon: Compass },
  { emoji: '🏛️', name: 'Campus Agent',       desc: 'Surfaces events, clubs, and campus collaborators near you.',                   color: '#22C55E', Icon: Globe },
  { emoji: '🎯', name: 'Match Agent',        desc: 'Builds your opportunity profile and scores every application fit.',            color: '#EC4899', Icon: Brain },
  { emoji: '🌿', name: 'Wellness Agent',     desc: 'Monitors burnout signals and balances your focus vs recovery ratio.',         color: '#14B8A6', Icon: HeartPulse },
];

const STATS = [
  { value: '10,000+', label: 'Students',     Icon: Users },
  { value: '8',       label: 'AI Agents',    Icon: Sparkles },
  { value: '50+',     label: 'Institutions', Icon: Globe },
  { value: '99.9%',   label: 'Uptime',       Icon: Shield },
];

const STEPS = [
  { step: '01', title: 'Create your account',    desc: 'Sign up in 30 seconds — just your name, email, and role.' },
  { step: '02', title: 'Build your fingerprint', desc: '5-minute onboarding maps your cognitive style and goals.' },
  { step: '03', title: 'Let your agents run',    desc: '8 autonomous AI agents start working on your campus life immediately.' },
];

export default function LandingPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const user = localStorage.getItem('arc_user');
    const onboarded = localStorage.getItem('arc_onboarded');
    if (user || onboarded === 'true') {
      router.replace('/dashboard');
    } else {
      setReady(true);
    }
  }, [router]);

  if (!ready) return <div className="h-screen bg-[#1A1917]" />;

  return (
    <div className="min-h-screen bg-[#FAFAF8] font-sans">
      {/* ── NAV ──────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-[#FAFAF8]/90 backdrop-blur border-b border-[#E8E5DF]">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center shadow-sm">
              <Sparkles size={16} className="text-white" />
            </div>
            <span className="font-bold text-xl text-[#1A1917] tracking-tight">ARC</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#6B6860]">
            <a href="#agents" className="hover:text-[#1A1917] transition-colors">Agents</a>
            <a href="#how-it-works" className="hover:text-[#1A1917] transition-colors">How it works</a>
            <a href="#stats" className="hover:text-[#1A1917] transition-colors">Platform</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/login" className="hidden sm:flex text-sm font-medium text-[#6B6860] hover:text-[#1A1917] px-3.5 py-2 rounded-lg transition-colors">
              Sign in
            </Link>
            <Link href="/signup" className="flex items-center gap-1.5 text-sm font-semibold bg-[#1A1917] text-white px-4 py-2 rounded-xl hover:bg-[#2A2825] transition-colors shadow-sm">
              Get Started <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* ── HERO ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#1A1917] via-[#24221F] to-[#1A1917] text-white">
        <div className="absolute top-[-80px] left-[-80px] w-[500px] h-[500px] rounded-full bg-[#5B4EFF]/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-[-80px] right-[-80px] w-[400px] h-[400px] rounded-full bg-[#A855F7]/15 blur-3xl pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-6 pt-24 pb-28 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
            <span className="text-xs font-medium text-white/80">8 AI agents — running autonomously</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.08] tracking-tight mb-6 max-w-4xl mx-auto">
            Your campus life,<br />
            <span className="bg-gradient-to-r from-[#818CF8] to-[#C084FC] bg-clip-text text-transparent">
              supercharged by AI.
            </span>
          </h1>
          <p className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
            ARC gives every student 8 autonomous AI agents that manage studying, planning, research, skills, opportunities, and wellness — all in one platform.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/signup" className="flex items-center gap-2 bg-[#5B4EFF] hover:bg-[#4A3EDD] text-white font-semibold text-base px-7 py-3.5 rounded-xl transition-all shadow-lg shadow-[#5B4EFF]/30">
              Create free account <ArrowRight size={16} />
            </Link>
            <Link href="/login" className="flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-medium text-base px-7 py-3.5 rounded-xl transition-all">
              Sign in to your space
            </Link>
          </div>
          <p className="text-xs text-white/30 mt-5">Free for students · No credit card required</p>
        </div>
      </section>

      {/* ── AGENTS ───────────────────────────────────────────────────── */}
      <section id="agents" className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-14">
          <span className="text-xs font-semibold tracking-widest text-[#5B4EFF] uppercase">The Platform</span>
          <h2 className="text-3xl md:text-4xl font-bold text-[#1A1917] mt-2 mb-3">8 agents. One mission.</h2>
          <p className="text-[#6B6860] max-w-xl mx-auto text-base">
            Each agent specialises in one dimension of your academic life and runs 24/7 in the background.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {AGENTS.map((agent) => (
            <div key={agent.name} className="group bg-white border border-[#E8E5DF] rounded-2xl p-5 hover:shadow-md hover:border-[#D4CFFF] transition-all">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: agent.color }}>
                  <agent.Icon size={16} />
                </div>
                <span className="text-sm">{agent.emoji}</span>
              </div>
              <h3 className="font-semibold text-[#1A1917] text-sm mb-1.5">{agent.name}</h3>
              <p className="text-xs text-[#9B9994] leading-relaxed">{agent.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────── */}
      <section id="how-it-works" className="bg-[#F3F1ED] border-y border-[#E8E5DF]">
        <div className="max-w-7xl mx-auto px-6 py-24">
          <div className="text-center mb-14">
            <span className="text-xs font-semibold tracking-widest text-[#5B4EFF] uppercase">How it works</span>
            <h2 className="text-3xl md:text-4xl font-bold text-[#1A1917] mt-2">Up and running in minutes</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div key={s.step} className="bg-white rounded-2xl border border-[#E8E5DF] p-7 flex flex-col gap-4">
                <span className="text-4xl font-extrabold text-[#E8E5DF]">{s.step}</span>
                <div>
                  <h3 className="font-bold text-[#1A1917] text-base mb-1.5">{s.title}</h3>
                  <p className="text-sm text-[#6B6860] leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── STATS + FINAL CTA ────────────────────────────────────────── */}
      <section id="stats" className="max-w-7xl mx-auto px-6 py-24">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-20">
          {STATS.map((s) => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl p-6 text-center">
              <s.Icon size={20} className="text-[#5B4EFF] mx-auto mb-3" />
              <p className="text-3xl font-extrabold text-[#1A1917]">{s.value}</p>
              <p className="text-xs text-[#9B9994] mt-1 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="bg-gradient-to-br from-[#1A1917] to-[#2A2825] rounded-3xl p-10 md:p-14 text-white">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything you need. Nothing you don&apos;t.</h2>
            <p className="text-white/60 mb-10 text-base leading-relaxed">
              Built for students who want to spend less time managing and more time doing.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left mb-10">
              {[
                'Personalised cognitive fingerprint', 'Spaced-repetition flashcards',
                'Eisenhower & Pomodoro flow tools',   'Real-time opportunity matching',
                'Campus social orbit',                'Collaborative research discovery',
                'Skills gap tracking',                'Burnout & wellness monitoring',
                'Full Supabase-powered backend',      'GDPR compliant — your data stays yours',
              ].map(f => (
                <div key={f} className="flex items-center gap-2.5 text-sm text-white/75">
                  <Check size={14} className="text-[#22C55E] flex-shrink-0" /> {f}
                </div>
              ))}
            </div>
            <Link href="/signup" className="inline-flex items-center gap-2 bg-[#5B4EFF] hover:bg-[#4A3EDD] text-white font-semibold text-base px-8 py-3.5 rounded-xl transition-all shadow-lg shadow-[#5B4EFF]/40">
              Start for free <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────── */}
      <footer className="border-t border-[#E8E5DF] bg-[#F3F1ED]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[#5B4EFF] flex items-center justify-center">
              <span className="text-white font-bold text-[10px]">K</span>
            </div>
            <span className="font-bold text-[#1A1917] text-sm">ARC</span>
          </div>
          <p className="text-xs text-[#9B9994]">© 2026 ARC. Built for students, by students.</p>
          <div className="flex items-center gap-4 text-xs text-[#9B9994]">
            <Link href="/login" className="hover:text-[#1A1917] transition-colors">Sign in</Link>
            <Link href="/signup" className="hover:text-[#1A1917] transition-colors">Sign up</Link>
            <span className="flex items-center gap-1.5">
              <BarChart3 size={11} className="inline" /> All systems operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
