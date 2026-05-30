'use client';
import { useEffect, useState } from 'react';

export type UserRole = 'student' | 'teacher' | 'club' | 'alumni' | 'recruiter' | 'mentor';

export interface ArcUser {
  id?: string;
  name: string;
  email?: string;
  role: UserRole;
  initials: string;
  institution?: string;
  age?: string;
  subjects?: string[];
  achievements?: string[];
  goals?: string;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map(w => w[0].toUpperCase())
    .slice(0, 2)
    .join('') || '?';
}

const DEFAULT_USER: ArcUser = { name: '', role: 'student', initials: '?' };

export function useUser(): ArcUser {
  const [user, setUser] = useState<ArcUser>(DEFAULT_USER);

  useEffect(() => {
    // Read extended profile fields (subjects, achievements, age, goals)
    let profileData: Record<string, any> = {};
    try {
      const rawP = localStorage.getItem('arc_profile');
      if (rawP) profileData = JSON.parse(rawP);
    } catch { /* ignore */ }

    // Primary: arc_user (set by login or signup page)
    try {
      const raw = localStorage.getItem('arc_user');
      if (raw) {
        const u = JSON.parse(raw);
        const name = u.name || u.email?.split('@')[0] || 'You';
        setUser({
          id: u.id,
          name,
          email: u.email,
          role: (['student', 'teacher', 'club', 'alumni', 'recruiter', 'mentor'].includes(u.role) ? u.role : 'student') as UserRole,
          initials: getInitials(name),
          institution: u.institution,
          age: profileData.age,
          subjects: profileData.subjects,
          achievements: profileData.achievements,
          goals: profileData.goals,
        });
        return;
      }
    } catch { /* ignore */ }

    // Fallback: arc_profile (set by onboarding without going through login/signup)
    try {
      if (profileData.name || profileData.university) {
        const name = profileData.name || 'You';
        setUser({
          name,
          role: 'student',
          initials: getInitials(name),
          institution: profileData.university,
          age: profileData.age,
          subjects: profileData.subjects,
          achievements: profileData.achievements,
          goals: profileData.goals,
        });
      }
    } catch { /* ignore */ }
  }, []);

  return user;
}
