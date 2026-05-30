'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight, ChevronLeft, Check, Sparkles,
  BookOpen, Brain, Target, Zap, Users, Microscope, Compass, HeartPulse, X, Plus,
} from 'lucide-react';

// ── Step metadata ──────────────────────────────────────────────────────────
const STEPS = [
  { id: 'welcome',      label: 'Welcome' },
  { id: 'profile',      label: 'Profile' },
  { id: 'fingerprint',  label: 'Fingerprint' },
  { id: 'agents',       label: 'Agents' },
  { id: 'done',         label: 'Done' },
];

// ── Cognitive fingerprint dimensions ──────────────────────────────────────
const DIMENSIONS = [
  { id: 'analytical',  label: 'Analytical Precision',    low: 'Intuitive',   high: 'Systematic',   emoji: '🧮' },
  { id: 'creative',    label: 'Creative Synthesis',      low: 'Structured',  high: 'Free-form',    emoji: '🎨' },
  { id: 'systems',     label: 'Systems Thinking',        low: 'Detail-first', high: 'Big-picture', emoji: '🔗' },
  { id: 'research',    label: 'Research Depth',          low: 'Breadth',     high: 'Deep-dive',    emoji: '🔬' },
  { id: 'social',      label: 'Social Intelligence',     low: 'Independent', high: 'Collaborative',emoji: '🤝' },
  { id: 'execution',   label: 'Execution Speed',         low: 'Deliberate',  high: 'Rapid',        emoji: '⚡' },
];

// ── ARC agents ────────────────────────────────────────────────────────────
const AGENTS = [
  { id: 'study',       name: 'Study Agent',       emoji: '📚', desc: 'Plans sessions, flashcards, spaced repetition',   Icon: BookOpen  },
  { id: 'flow',        name: 'Flow Agent',         emoji: '🗓️', desc: 'Daily planner, Pomodoro, task prioritisation',    Icon: Target    },
  { id: 'research',    name: 'Research Agent',     emoji: '🔬', desc: 'Finds papers, labs, faculty connections',          Icon: Microscope},
  { id: 'skill',       name: 'Skill Agent',        emoji: '⚡', desc: 'Tracks skill gaps, recommends learning paths',     Icon: Zap       },
  { id: 'opportunity', name: 'Opportunity Agent',  emoji: '🔭', desc: 'Matches internships, fellowships & hackathons',    Icon: Compass   },
  { id: 'campus',      name: 'Campus Agent',       emoji: '🏛️', desc: 'Surfaces events, clubs, and collaborators',       Icon: Users     },
  { id: 'match',       name: 'Match Agent',        emoji: '🎯', desc: 'Builds your opportunity match profile',            Icon: Brain     },
  { id: 'wellness',    name: 'Wellness Agent',     emoji: '🌿', desc: 'Monitors wellbeing and focus balance',             Icon: HeartPulse},
];

// ── Slide variants ─────────────────────────────────────────────────────────
function slideVariants(dir: number) {
  return {
    enter:  { x: dir * 40, opacity: 0 },
    center: { x: 0, opacity: 1, transition: { duration: 0.28, ease: 'easeOut' as const } },
    exit:   { x: dir * -40, opacity: 0, transition: { duration: 0.18, ease: 'easeIn' as const } },
  };
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);               // +1 = forward, -1 = backward

  // Profile state
  const [profile, setProfile] = useState({
    name: '', university: '', major: '', year: '2nd Year',
    age: '', subjects: [] as string[], achievements: [] as string[],
  });
  const [subjectInput, setSubjectInput] = useState('');

  // Fingerprint state (each 1-5)
  const [fingerprint, setFingerprint] = useState<Record<string, number>>(
    Object.fromEntries(DIMENSIONS.map(d => [d.id, 3]))
  );

  // Agent toggles (all on by default)
  const [agentToggles, setAgentToggles] = useState<Record<string, boolean>>(
    Object.fromEntries(AGENTS.map(a => [a.id, true]))
  );

  const go = (nextStep: number) => {
    setDir(nextStep > step ? 1 : -1);
    setStep(nextStep);
  };

  const finish = () => {
    // Persist onboarding data
    localStorage.setItem('arc_onboarded', 'true');
    localStorage.setItem('arc_profile', JSON.stringify({
      name: profile.name,
      university: profile.university,
      major: profile.major,
      year: profile.year,
      age: profile.age,
      subjects: profile.subjects,
      achievements: profile.achievements,
    }));
    localStorage.setItem('arc_fingerprint', JSON.stringify(fingerprint));
    localStorage.setItem('arc_agents', JSON.stringify(agentToggles));
    // Sync into arc_user so useUser hook picks it up everywhere
    const existingRaw = localStorage.getItem('arc_user');
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    const name = profile.name.trim() || existing.name || 'Student';
    const initials = name.split(' ').filter(Boolean).map((w: string) => w[0].toUpperCase()).slice(0, 2).join('');
    localStorage.setItem('arc_user', JSON.stringify({
      ...existing,
      name,
      institution: profile.university,
      role: existing.role || 'student',
      initials,
    }));
    // Ensure middleware auth cookie is set (covers demo-mode signup flow)
    document.cookie = 'arc_auth=1; path=/; max-age=604800; samesite=lax';
    router.replace('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center px-4 py-10">
      {/* Progress dots */}
      {step > 0 && step < 4 && (
        <div className="flex items-center gap-2 mb-8">
          {STEPS.slice(1, 4).map((s, i) => {
            const idx = i + 1;
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    step === idx ? 'bg-[#5B4EFF] w-6' :
                    step > idx  ? 'bg-[#22C55E]' :
                    'bg-[#E8E5DF]'
                  }`}
                />
                {i < 2 && <div className={`w-8 h-px ${step > idx ? 'bg-[#22C55E]' : 'bg-[#E8E5DF]'}`} />}
              </div>
            );
          })}
        </div>
      )}

      {/* Card container */}
      <div className="w-full max-w-xl relative" style={{ minHeight: 420 }}>
        <AnimatePresence mode="wait" custom={dir}>
          {/* ── Step 0: Welcome ─────────────────────────────────────────── */}
          {step === 0 && (
            <motion.div key="welcome" variants={slideVariants(dir)} initial="enter" animate="center" exit="exit" custom={dir}
              className="absolute inset-0 flex flex-col items-center text-center px-6 pt-2">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center mb-5 shadow-lg">
                <Sparkles size={28} className="text-white" />
              </div>
              <h1 className="text-2xl font-bold text-[#1A1917] tracking-tight mb-2">Welcome to ARC</h1>
              <p className="text-sm text-[#6B6860] max-w-xs leading-relaxed mb-6">
                Your AI-powered academic co-pilot. 8 specialised agents work autonomously to manage every dimension of your academic life.
              </p>

              {/* Agent emoji row */}
              <div className="flex flex-wrap justify-center gap-2 mb-8">
                {AGENTS.map(a => (
                  <div key={a.id} className="w-10 h-10 rounded-xl bg-white border border-[#E8E5DF] shadow-sm flex items-center justify-center text-lg" title={a.name}>
                    {a.emoji}
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#9B9994] mb-6 max-w-xs">Takes about 2 minutes. We'll personalise your agent configuration.</p>
              <button
                onClick={() => go(1)}
                className="flex items-center gap-2 bg-[#5B4EFF] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-[#4A3DE8] transition-colors shadow-md"
              >
                Get Started <ChevronRight size={16} />
              </button>
            </motion.div>
          )}

          {/* ── Step 1: Profile ──────────────────────────────────────────── */}
          {step === 1 && (
            <motion.div key="profile" variants={slideVariants(dir)} initial="enter" animate="center" exit="exit" custom={dir}
              className="absolute inset-0 flex flex-col px-2">
              <h2 className="text-lg font-bold text-[#1A1917] mb-1">Your profile</h2>
              <p className="text-xs text-[#9B9994] mb-5">Help your agents understand your context.</p>

              <div className="space-y-3">
                {[
                  { key: 'name',       label: 'Full Name',       placeholder: 'Viraj Patel' },
                  { key: 'university', label: 'University',      placeholder: 'IIT Bombay' },
                  { key: 'major',      label: 'Major / Branch',  placeholder: 'Computer Science & Engineering' },
                ].map(f => (
                  <div key={f.key}>
                    <label className="text-[11px] font-semibold text-[#6B6860] uppercase tracking-wide block mb-1">{f.label}</label>
                    <input
                      value={(profile as any)[f.key]}
                      onChange={e => setProfile(p => ({ ...p, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full border border-[#E8E5DF] rounded-xl px-3.5 py-2.5 text-sm text-[#1A1917] bg-white outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all placeholder-[#D4D0C8]"
                    />
                  </div>
                ))}

                <div>
                  <label className="text-[11px] font-semibold text-[#6B6860] uppercase tracking-wide block mb-1">Year</label>
                  <div className="flex gap-2">
                    {['1st Year', '2nd Year', '3rd Year', '4th Year', 'Masters', 'PhD'].map(y => (
                      <button
                        key={y}
                        onClick={() => setProfile(p => ({ ...p, year: y }))}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-all ${
                          profile.year === y
                            ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]'
                            : 'bg-white text-[#6B6860] border-[#E8E5DF] hover:border-[#5B4EFF]/40'
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Age */}
                <div>
                  <label className="text-[11px] font-semibold text-[#6B6860] uppercase tracking-wide block mb-1">Age</label>
                  <input
                    type="number" min="14" max="60"
                    value={profile.age}
                    onChange={e => setProfile(p => ({ ...p, age: e.target.value }))}
                    placeholder="e.g. 20"
                    className="w-28 border border-[#E8E5DF] rounded-xl px-3.5 py-2.5 text-sm text-[#1A1917] bg-white outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all placeholder-[#D4D0C8]"
                  />
                </div>

                {/* Subjects chip input */}
                <div>
                  <label className="text-[11px] font-semibold text-[#6B6860] uppercase tracking-wide block mb-1">Current Subjects</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {profile.subjects.map((s, idx) => (
                      <span key={idx} className="flex items-center gap-1 bg-[#EEF2FF] text-[#5B4EFF] text-xs font-medium px-2.5 py-1 rounded-lg">
                        {s}
                        <button onClick={() => setProfile(p => ({ ...p, subjects: p.subjects.filter((_, i) => i !== idx) }))}>
                          <X size={9} className="opacity-60 hover:opacity-100" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subjectInput}
                      onChange={e => setSubjectInput(e.target.value)}
                      onKeyDown={e => {
                        if ((e.key === 'Enter' || e.key === ',') && subjectInput.trim()) {
                          e.preventDefault();
                          const val = subjectInput.trim().replace(/,$/, '');
                          if (val && !profile.subjects.includes(val))
                            setProfile(p => ({ ...p, subjects: [...p.subjects, val] }));
                          setSubjectInput('');
                        }
                      }}
                      placeholder="e.g. Algorithms, ML, Physics…"
                      className="flex-1 border border-[#E8E5DF] rounded-xl px-3.5 py-2.5 text-sm text-[#1A1917] bg-white outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all placeholder-[#D4D0C8]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = subjectInput.trim();
                        if (val && !profile.subjects.includes(val))
                          setProfile(p => ({ ...p, subjects: [...p.subjects, val] }));
                        setSubjectInput('');
                      }}
                      className="px-3 rounded-xl bg-[#5B4EFF]/10 text-[#5B4EFF] hover:bg-[#5B4EFF]/20 transition-colors"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={() => go(0)} className="flex items-center gap-1 text-sm text-[#9B9994] hover:text-[#6B6860] transition-colors">
                  <ChevronLeft size={15} /> Back
                </button>
                <button
                  onClick={() => go(2)}
                  className="ml-auto flex items-center gap-2 bg-[#5B4EFF] text-white font-semibold text-sm px-5 py-2.5 rounded-xl hover:bg-[#4A3DE8] transition-colors"
                >
                  Continue <ChevronRight size={15} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 2: Cognitive Fingerprint ────────────────────────────── */}
          {step === 2 && (
            <motion.div key="fingerprint" variants={slideVariants(dir)} initial="enter" animate="center" exit="exit" custom={dir}
              className="absolute inset-0 flex flex-col px-2">
              <h2 className="text-lg font-bold text-[#1A1917] mb-1">Cognitive fingerprint</h2>
              <p className="text-xs text-[#9B9994] mb-5">How does your mind naturally operate? Your agents use this to adapt their strategies.</p>

              <div className="space-y-4 flex-1 overflow-y-auto pr-1">
                {DIMENSIONS.map(dim => (
                  <div key={dim.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-[#1A1917]">{dim.emoji} {dim.label}</span>
                      <span className="text-[10px] text-[#5B4EFF] font-bold w-4 text-center">{fingerprint[dim.id]}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] text-[#9B9994] w-16 text-right">{dim.low}</span>
                      <input
                        type="range" min={1} max={5} step={1}
                        value={fingerprint[dim.id]}
                        onChange={e => setFingerprint(f => ({ ...f, [dim.id]: Number(e.target.value) }))}
                        className="flex-1 h-1.5 accent-[#5B4EFF] cursor-pointer"
                      />
                      <span className="text-[9px] text-[#9B9994] w-16">{dim.high}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 mt-5">
                <button onClick={() => go(1)} className="flex items-center gap-1 text-sm text-[#9B9994] hover:text-[#6B6860] transition-colors">
                  <ChevronLeft size={15} /> Back
                </button>
                <button
                  onClick={() => go(3)}
                  className="ml-auto flex items-center gap-2 bg-[#5B4EFF] text-white font-semibold text-sm px-5 py-2.5 rounded-xl hover:bg-[#4A3DE8] transition-colors"
                >
                  Continue <ChevronRight size={15} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 3: Agent preferences ────────────────────────────────── */}
          {step === 3 && (
            <motion.div key="agents" variants={slideVariants(dir)} initial="enter" animate="center" exit="exit" custom={dir}
              className="absolute inset-0 flex flex-col px-2">
              <h2 className="text-lg font-bold text-[#1A1917] mb-1">Activate your agents</h2>
              <p className="text-xs text-[#9B9994] mb-4">All agents are on by default. You can change this anytime in Settings.</p>

              <div className="grid grid-cols-2 gap-2.5 flex-1 overflow-y-auto pr-1">
                {AGENTS.map(agent => {
                  const on = agentToggles[agent.id];
                  return (
                    <button
                      key={agent.id}
                      onClick={() => setAgentToggles(t => ({ ...t, [agent.id]: !t[agent.id] }))}
                      className={`text-left p-3 rounded-xl border transition-all relative overflow-hidden ${
                        on
                          ? 'bg-white border-[#5B4EFF]/30 shadow-sm'
                          : 'bg-[#F3F1ED] border-[#E8E5DF] opacity-60'
                      }`}
                    >
                      {on && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#22C55E] flex items-center justify-center">
                          <Check size={9} className="text-white" strokeWidth={3} />
                        </div>
                      )}
                      <div className="text-xl mb-1">{agent.emoji}</div>
                      <p className="text-xs font-semibold text-[#1A1917]">{agent.name}</p>
                      <p className="text-[9px] text-[#9B9994] leading-snug mt-0.5 line-clamp-2">{agent.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 mt-4">
                <button onClick={() => go(2)} className="flex items-center gap-1 text-sm text-[#9B9994] hover:text-[#6B6860] transition-colors">
                  <ChevronLeft size={15} /> Back
                </button>
                <button
                  onClick={() => go(4)}
                  className="ml-auto flex items-center gap-2 bg-[#5B4EFF] text-white font-semibold text-sm px-5 py-2.5 rounded-xl hover:bg-[#4A3DE8] transition-colors"
                >
                  Almost done <ChevronRight size={15} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 4: Done ─────────────────────────────────────────────── */}
          {step === 4 && (
            <motion.div key="done" variants={slideVariants(dir)} initial="enter" animate="center" exit="exit" custom={dir}
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              {/* Celebration ring */}
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center shadow-xl">
                  <Check size={36} className="text-white" strokeWidth={2.5} />
                </div>
                <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#22C55E] flex items-center justify-center shadow-md">
                  <Sparkles size={12} className="text-white" />
                </div>
              </div>

              <h2 className="text-2xl font-bold text-[#1A1917] mb-2">ARC is ready!</h2>
              <p className="text-sm text-[#6B6860] max-w-xs leading-relaxed mb-2">
                {profile.name ? `Welcome, ${profile.name.split(' ')[0]}!` : 'Welcome!'} Your agents are calibrated to your cognitive fingerprint and have started their first scan.
              </p>

              {/* Mini agent status grid */}
              <div className="flex flex-wrap justify-center gap-1.5 mb-6">
                {AGENTS.filter(a => agentToggles[a.id]).map(a => (
                  <div key={a.id} className="flex items-center gap-1 bg-white border border-[#E8E5DF] rounded-lg px-2 py-1.5 shadow-sm">
                    <span className="text-sm">{a.emoji}</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                  </div>
                ))}
              </div>

              <button
                onClick={finish}
                className="flex items-center gap-2 bg-[#5B4EFF] text-white font-bold text-sm px-8 py-3 rounded-xl hover:bg-[#4A3DE8] transition-colors shadow-lg"
              >
                Open Dashboard <ChevronRight size={16} />
              </button>

              <button onClick={() => go(3)} className="mt-4 text-xs text-[#9B9994] hover:text-[#6B6860] transition-colors">
                ← Go back
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
