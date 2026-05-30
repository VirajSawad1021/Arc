'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Brain, Fingerprint,
  CalendarDays, Timer, Grid2x2, BookOpen, BarChart3,
  GraduationCap, Target, TrendingUp, Search,
  Globe, Globe2, Sparkles,
  Trophy, Flag, Zap, Settings,
  Bot, ChevronRight, Wifi,
  Users, DollarSign, Calendar, BookMarked,
  Mail, Video, LayoutGrid, X, LogOut, User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import NotificationCenter from '@/components/ui/NotificationCenter';
import { useUser } from '@/hooks/useUser';
import { createClient } from '@/lib/supabase';

type UserRole = 'student' | 'teacher' | 'club' | 'alumni' | 'recruiter' | 'mentor';

interface SidebarProps {
  role?: UserRole;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const STUDENT_NAV: NavSection[] = [
  {
    title: 'PERSONAL',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard size={14} /> },
      { label: 'My Agents', href: '/agents', icon: <Bot size={14} />, badge: '8' },
      { label: 'Cognitive Fingerprint', href: '/cognitive-fingerprint', icon: <Fingerprint size={14} /> },
    ],
  },
  {
    title: 'FLOW',
    items: [
      { label: 'Daily Planner', href: '/flow/daily-planner', icon: <CalendarDays size={14} /> },
      { label: 'Pomodoro', href: '/flow/pomodoro', icon: <Timer size={14} /> },
      { label: 'Eisenhower Matrix', href: '/flow/eisenhower', icon: <Grid2x2 size={14} /> },
      { label: 'Flashcards', href: '/flow/flashcards', icon: <BookOpen size={14} /> },
      { label: 'Study Analytics', href: '/flow/analytics', icon: <BarChart3 size={14} /> },
    ],
  },
  {
    title: 'ACADEMIC',
    items: [
      { label: 'Study Agent', href: '/academic/study', icon: <BookMarked size={14} /> },
      { label: 'Exam Agent', href: '/academic/exam', icon: <Target size={14} /> },
      { label: 'Grade Predictor', href: '/academic/grades', icon: <TrendingUp size={14} /> },
      { label: 'Research Agent', href: '/academic/research', icon: <Search size={14} /> },
    ],
  },
  {
    title: 'NETWORK',
    items: [
      { label: 'Campus Orbit', href: '/campus-orbit', icon: <Globe size={14} /> },
      { label: 'Open Orbit', href: '/open-orbit', icon: <Globe2 size={14} /> },
      { label: 'ARC MATCH', href: '/arc-match', icon: <Sparkles size={14} />, badge: '3' },
    ],
  },
  {
    title: 'PROFILE',
    items: [
      { label: 'Edit Profile', href: '/profile/edit', icon: <User size={14} /> },
      { label: 'Achievements', href: '/profile/achievements', icon: <Trophy size={14} /> },
      { label: 'Goals', href: '/profile/goals', icon: <Flag size={14} /> },
      { label: 'Skills', href: '/profile/skills', icon: <Zap size={14} /> },
      { label: 'Settings', href: '/settings', icon: <Settings size={14} /> },
    ],
  },
];

const TEACHER_NAV: NavSection[] = [
  {
    title: 'CLASSROOM',
    items: [
      { label: 'My Classes', href: '/teacher/classes', icon: <GraduationCap size={14} /> },
      { label: 'Student Monitor', href: '/teacher/monitor', icon: <Users size={14} /> },
      { label: 'Mail Triage', href: '/teacher/mail', icon: <Mail size={14} />, badge: '4' },
    ],
  },
  {
    title: 'COMMUNICATION',
    items: [
      { label: 'Send Mail', href: '/teacher/send-mail', icon: <Mail size={14} /> },
      { label: 'Schedule Meet', href: '/teacher/schedule', icon: <Video size={14} /> },
    ],
  },
  {
    title: 'NETWORK',
    items: [
      { label: 'Campus Orbit', href: '/campus-orbit', icon: <Globe size={14} /> },
    ],
  },
];

const CLUB_NAV: NavSection[] = [
  {
    title: 'CLUB',
    items: [
      { label: 'Members', href: '/club/members', icon: <Users size={14} /> },
      { label: 'Budget', href: '/club/budget', icon: <DollarSign size={14} /> },
      { label: 'Events', href: '/club/events', icon: <Calendar size={14} /> },
      { label: 'Programs', href: '/club/programs', icon: <BookMarked size={14} /> },
    ],
  },
  {
    title: 'NETWORK',
    items: [
      { label: 'Campus Orbit', href: '/campus-orbit', icon: <Globe size={14} /> },
    ],
  },
];

const ALUMNI_NAV: NavSection[] = [
  {
    title: 'YOUR NETWORK',
    items: [
      { label: 'Alumni Hub', href: '/alumni/dashboard', icon: <LayoutDashboard size={14} /> },
      { label: 'Mentorship', href: '/alumni/mentorship', icon: <Users size={14} /> },
      { label: 'Career Sharing', href: '/alumni/career', icon: <TrendingUp size={14} /> },
    ],
  },
  {
    title: 'ORBIT',
    items: [
      { label: 'Campus Orbit', href: '/campus-orbit', icon: <Globe size={14} /> },
      { label: 'Open Orbit', href: '/open-orbit', icon: <Globe2 size={14} /> },
    ],
  },
  {
    title: 'PROFILE',
    items: [
      { label: 'Edit Profile', href: '/profile/edit', icon: <User size={14} /> },
      { label: 'Settings', href: '/settings', icon: <Settings size={14} /> },
    ],
  },
];

const RECRUITER_NAV: NavSection[] = [
  {
    title: 'DISCOVER',
    items: [
      { label: 'Dashboard', href: '/recruiter/dashboard', icon: <LayoutDashboard size={14} /> },
      { label: 'Browse Profiles', href: '/recruiter/profiles', icon: <Users size={14} /> },
      { label: 'Post Opportunity', href: '/recruiter/post', icon: <Zap size={14} /> },
    ],
  },
  {
    title: 'ORBIT',
    items: [
      { label: 'Open Orbit', href: '/open-orbit', icon: <Globe2 size={14} /> },
      { label: 'ARC MATCH', href: '/arc-match', icon: <Sparkles size={14} /> },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { label: 'Edit Profile', href: '/profile/edit', icon: <User size={14} /> },
      { label: 'Settings', href: '/settings', icon: <Settings size={14} /> },
    ],
  },
];

const MENTOR_NAV: NavSection[] = [
  {
    title: 'MENTORING',
    items: [
      { label: 'Dashboard', href: '/mentor/dashboard', icon: <LayoutDashboard size={14} /> },
      { label: 'My Mentees', href: '/mentor/mentees', icon: <Users size={14} /> },
      { label: 'Sessions', href: '/mentor/sessions', icon: <Video size={14} /> },
    ],
  },
  {
    title: 'ORBIT',
    items: [
      { label: 'Open Orbit', href: '/open-orbit', icon: <Globe2 size={14} /> },
      { label: 'ARC MATCH', href: '/arc-match', icon: <Sparkles size={14} /> },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { label: 'Edit Profile', href: '/profile/edit', icon: <User size={14} /> },
      { label: 'Settings', href: '/settings', icon: <Settings size={14} /> },
    ],
  },
];

const NAV_BY_ROLE: Record<UserRole, NavSection[]> = {
  student: STUDENT_NAV,
  teacher: TEACHER_NAV,
  club: CLUB_NAV,
  alumni: ALUMNI_NAV,
  recruiter: RECRUITER_NAV,
  mentor: MENTOR_NAV,
};

export default function Sidebar({ role = 'student', mobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUser();
  const effectiveRole = (['student', 'teacher', 'club', 'alumni', 'recruiter', 'mentor'].includes(user.role) ? user.role : role) as UserRole;
  const sections = NAV_BY_ROLE[effectiveRole];

  const handleLogout = async () => {
    // Clear all auth state
    localStorage.removeItem('arc_user');
    localStorage.removeItem('arc_profile');
    localStorage.removeItem('arc_onboarded');
    // Clear auth cookie
    document.cookie = 'arc_auth=; path=/; max-age=0';
    // Supabase sign-out
    try { await createClient().auth.signOut(); } catch { /* ignore */ }
    router.push('/');
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full bg-[#F3F1ED] border-r border-[#E8E5DF] w-56 flex-shrink-0">
      {/* Logo + notification bell */}
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-[#E8E5DF]">
        <div className="w-7 h-7 rounded-lg bg-[#5B4EFF] flex items-center justify-center">
          <span className="text-white font-bold text-xs">K</span>
        </div>
        <div className="flex-1 min-w-0">
          <span className="font-bold text-[#1A1917] text-base tracking-tight">ARC</span>
          <div className="flex items-center gap-1 mt-0.5">
            <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
            <span className="text-[9px] font-medium text-[#22C55E]">8 agents active</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <NotificationCenter />
          {/* Close button only on mobile */}
          {onMobileClose && (
            <button
              onClick={onMobileClose}
              className="md:hidden p-1.5 rounded-lg text-[#6B6860] hover:bg-white/60 transition-colors"
              aria-label="Close navigation"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {sections.map((section) => (
          <div key={section.title} className="mb-4">
            <p className="text-[9px] font-semibold text-[#9B9994] tracking-widest px-2 mb-1">
              {section.title}
            </p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onMobileClose}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-all group',
                      isActive
                        ? 'bg-white text-[#1A1917] font-medium shadow-sm border border-[#E8E5DF]'
                        : 'text-[#6B6860] hover:bg-white/60 hover:text-[#1A1917]'
                    )}
                  >
                    <span className={isActive ? 'text-[#5B4EFF]' : 'text-[#9B9994] group-hover:text-[#6B6860]'}>
                      {item.icon}
                    </span>
                    <span className="flex-1 truncate text-[13px]">{item.label}</span>
                    {item.badge && (
                      <span className="text-[10px] font-semibold bg-[#5B4EFF] text-white rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-[#E8E5DF] px-3 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 12px))' }}>
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-white/60 transition-all">
          <Link href="/profile/edit" className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {user.initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-semibold text-[#1A1917] truncate">{user.name || 'Your Account'}</p>
              <p className="text-[10px] text-[#9B9994] truncate capitalize">{user.role}</p>
            </div>
          </Link>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-1 rounded-lg hover:bg-[#EF4444]/10 text-[#9B9994] hover:text-[#EF4444] transition-all flex-shrink-0"
          >
            <LogOut size={12} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar — always visible on md+ */}
      <div className="hidden md:flex h-full">
        {sidebarContent}
      </div>

      {/* Mobile sidebar — slide-in overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              key="sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/30 md:hidden"
              onClick={onMobileClose}
            />
            {/* Drawer */}
            <motion.div
              key="sidebar-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 md:hidden flex h-full"
              style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingTop: 'env(safe-area-inset-top, 0px)' }}
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
