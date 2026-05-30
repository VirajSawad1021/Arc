'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import Sidebar from '@/components/layout/Sidebar';
import PageTransition from '@/components/ui/PageTransition';
import ErrorBoundary from '@/components/ui/ErrorBoundary';
import { useUser } from '@/hooks/useUser';

export default function AppLayout({ children, role }: { children: React.ReactNode; role?: 'student' | 'teacher' | 'club' | 'alumni' | 'recruiter' | 'mentor' }) {
  const { role: userRole } = useUser();
  const resolvedRole = role ?? ((['student', 'teacher', 'club', 'alumni', 'recruiter', 'mentor'].includes(userRole) ? userRole : 'student') as 'student' | 'teacher' | 'club' | 'alumni' | 'recruiter' | 'mentor');
  const pathname = usePathname();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#FAFAF8]">
      <Sidebar
        role={resolvedRole}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar — hidden on md+ */}
        <header className="flex md:hidden items-center gap-3 px-4 py-3 bg-[#F3F1ED] border-b border-[#E8E5DF] flex-shrink-0">
          <button
            onClick={() => setMobileSidebarOpen(true)}
            className="p-2 rounded-lg text-[#6B6860] hover:bg-white/70 transition-colors"
            aria-label="Open navigation"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#5B4EFF] flex items-center justify-center">
              <span className="text-white font-bold text-[10px]">K</span>
            </div>
            <span className="font-bold text-[#1A1917] text-sm tracking-tight">ARC</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <PageTransition pathname={pathname}>
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </PageTransition>
        </main>
      </div>
    </div>
  );
}

