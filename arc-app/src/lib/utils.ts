import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { startOfWeek, addDays, format, isToday as fnsIsToday } from 'date-fns';
import type { AgentType } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const AGENT_COLORS: Record<string, { color: string; bg: string; emoji: string; name: string }> = {
  study:       { color: '#6366F1', bg: '#EEF2FF', emoji: '📚', name: 'Study Agent' },
  exam:        { color: '#EC4899', bg: '#FDF2F8', emoji: '🎯', name: 'Exam Agent' },
  wellness:    { color: '#22C55E', bg: '#F0FDF4', emoji: '🧘', name: 'Wellness Agent' },
  opportunity: { color: '#F59E0B', bg: '#FFFBEB', emoji: '🔭', name: 'Opportunities Agent' },
  goal:        { color: '#8B5CF6', bg: '#F5F3FF', emoji: '📈', name: 'Goal Agent' },
  skill:       { color: '#14B8A6', bg: '#F0FDFA', emoji: '🧭', name: 'Skill Gap Agent' },
  grade:       { color: '#3B82F6', bg: '#EFF6FF', emoji: '📊', name: 'Grade Predictor' },
  achievement: { color: '#EF4444', bg: '#FEF2F2', emoji: '🏆', name: 'Achievement Agent' },
  teacher:     { color: '#7C3AED', bg: '#F5F3FF', emoji: '👩‍🏫', name: 'Teacher Agent' },
  club:        { color: '#D97706', bg: '#FFFBEB', emoji: '🎪', name: 'Club Agent' },
  manual:      { color: '#6B7280', bg: '#F9FAFB', emoji: '✏️', name: 'Manual' },
};

export function getAgentInfo(agentId: string) {
  return AGENT_COLORS[agentId] ?? AGENT_COLORS.manual;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatDateHeader(dateStr: string): { weekday: string; day: number; month: string; isToday: boolean } {
  const d = new Date(dateStr);
  return {
    weekday: format(d, 'EEE'),
    day: d.getDate(),
    month: format(d, 'MMM'),
    isToday: fnsIsToday(d),
  };
}

export function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function minutesToDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const SUBJECT_COLORS: Record<string, string> = {
  physics:     '#6366F1',
  chemistry:   '#EC4899',
  mathematics: '#F59E0B',
  biology:     '#22C55E',
  cs:          '#14B8A6',
  programming: '#14B8A6',
  research:    '#8B5CF6',
};

export function getSubjectColor(subject: string): string {
  return SUBJECT_COLORS[subject.toLowerCase()] ?? '#6B7280';
}

export function getWeekDays(referenceDate: Date = new Date()): string[] {
  const monday = startOfWeek(referenceDate, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) =>
    format(addDays(monday, i), 'yyyy-MM-dd')
  );
}
