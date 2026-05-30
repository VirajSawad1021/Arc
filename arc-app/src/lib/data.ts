import type {
  Agent, PlannerTask, AgentActivity, FlashcardDeck, Flashcard,
  Opportunity, CognitiveDimension, CampusPost, WellnessState,
  StudySession, Email
} from '@/types';

export const AGENTS: Agent[] = [
  { id: 'study',      name: 'Study Agent',        emoji: '📚', color: '#6366F1', bgColor: '#EEF2FF', description: 'Generates flashcards, Q&A docs, and study plans based on your syllabi and weak topics.', status: 'active', lastRun: '2 hours ago', tasksGenerated: 47 },
  { id: 'exam',       name: 'Exam Agent',          emoji: '🎯', color: '#EC4899', bgColor: '#FDF2F8', description: 'Builds exam prep timelines, mock questions, and revision schedules around your exam dates.', status: 'idle', lastRun: '1 day ago', tasksGenerated: 23 },
  { id: 'wellness',   name: 'Wellness Agent',      emoji: '🧘', color: '#22C55E', bgColor: '#F0FDF4', description: 'Monitors cognitive load, inserts rest blocks, and adjusts your schedule before burnout hits.', status: 'running', lastRun: '12 minutes ago', tasksGenerated: 18 },
  { id: 'opportunity',name: 'Opportunities Agent', emoji: '🔭', color: '#F59E0B', bgColor: '#FFFBEB', description: 'Continuously scans scholarship sites, fellowship databases, and job boards for matches.', status: 'active', lastRun: '3 hours ago', tasksGenerated: 12 },
  { id: 'goal',       name: 'Goal Agent',          emoji: '📈', color: '#8B5CF6', bgColor: '#F5F3FF', description: 'Translates your 1-year goal into monthly milestones and weekly planner tasks.', status: 'active', lastRun: '5 hours ago', tasksGenerated: 31 },
  { id: 'skill',      name: 'Skill Gap Agent',     emoji: '🧭', color: '#14B8A6', bgColor: '#F0FDFA', description: 'Identifies missing skills for your target career, and writes skill-building tasks into your planner.', status: 'idle', lastRun: '2 days ago', tasksGenerated: 9 },
  { id: 'grade',      name: 'Grade Predictor',     emoji: '📊', color: '#3B82F6', bgColor: '#EFF6FF', description: 'Predicts end-of-semester grades based on current data and writes corrective tasks when needed.', status: 'idle', lastRun: '1 day ago', tasksGenerated: 15 },
  { id: 'achievement',name: 'Achievement Agent',   emoji: '🏆', color: '#EF4444', bgColor: '#FEF2F2', description: 'Tracks your accomplishments, updates your CV, and drafts Notion portfolio entries.', status: 'active', lastRun: '6 hours ago', tasksGenerated: 7 },
  { id: 'research',   name: 'Research Agent',      emoji: '🔬', color: '#7C3AED', bgColor: '#F5F3FF', description: 'Finds academic papers, identifies research gaps, saves papers to your library, and connects you with lab openings matching your interests.', status: 'active', lastRun: '1 hour ago', tasksGenerated: 11 },
];

export const AGENT_MAP = Object.fromEntries(AGENTS.map(a => [a.id, a])) as Record<string, Agent>;

export const COGNITIVE_DIMENSIONS: CognitiveDimension[] = [
  { name: 'Reasoning Style', icon: '🧩', leftLabel: 'Systems', rightLabel: 'Detail', value: 72, description: 'You reason best when you see the full system first, then examine the details.', agentUsage: 'Study Agent delivers concept maps before detail breakdowns.', dataPoints: 47 },
  { name: 'Processing Mode', icon: '👁️', leftLabel: 'Visual', rightLabel: 'Verbal', value: 35, description: 'You process information most effectively through visual representations and diagrams.', agentUsage: 'Study Agent prioritizes diagrams, charts, and visual summaries.', dataPoints: 52 },
  { name: 'Pressure Response', icon: '⚡', leftLabel: 'Rises', rightLabel: 'Declines', value: 65, description: 'You tend to perform slightly better under moderate pressure, but performance dips at extremes.', agentUsage: 'Exam Agent schedules mock exams with increasing pressure levels.', dataPoints: 31 },
  { name: 'Collaboration Style', icon: '🤝', leftLabel: 'Independent', rightLabel: 'Collaborative', value: 40, description: 'You work best independently on deep technical tasks, but thrive in collaborative exploration.', agentUsage: 'Goal Agent balances solo project milestones with peer learning opportunities.', dataPoints: 38 },
  { name: 'Work Rhythm', icon: '🌅', leftLabel: 'Morning Peak', rightLabel: 'Evening Peak', value: 25, description: 'Your peak cognitive window is 8–11 AM. Focus quality drops significantly after 3 PM.', agentUsage: 'Planner Agent schedules deep work sessions before noon.', dataPoints: 64 },
  { name: 'Error Pattern', icon: '🔬', leftLabel: 'Conceptual', rightLabel: 'Procedural', value: 58, description: 'Your errors are slightly more procedural - small calculation mistakes in otherwise correct reasoning.', agentUsage: 'Study Agent adds procedural drill tasks to your planner during exam prep.', dataPoints: 29 },
];

// ── All data arrays empty — real data lives in Supabase ──────────────────────
export const PLANNER_TASKS:   PlannerTask[]   = [];
export const AGENT_ACTIVITY:  AgentActivity[] = [];
export const FLASHCARD_DECKS: FlashcardDeck[] = [];
export const FLASHCARDS:      Flashcard[]     = [];
export const OPPORTUNITIES:   Opportunity[]   = [];
export const CAMPUS_POSTS:    CampusPost[]    = [];
export const STUDY_SESSIONS:  StudySession[]  = [];
export const EMAILS:          Email[]         = [];
export const DEADLINES:       { id: string; title: string; subject: string; daysLeft: number; color: string }[] = [];

export const WELLNESS_STATE: WellnessState = {
  cognitiveLoad: 'low',
  burnoutRisk: 0,
  message: 'Your agents are monitoring your wellness. Check back soon.',
};

export const WEEKLY_STATS = {
  totalStudyHours: 0,
  subjectsStudied: 0,
  currentStreak: 0,
  focusQualityScore: 0,
  subjectBreakdown: [] as { subject: string; hours: number; color: string }[],
  dailyHours: [] as Record<string, number>[],
  focusQualityHistory: [] as { day: string; score: number }[],
};

export const GOAL_PROGRESS = {
  title: '',
  overall: 0,
  milestones: [] as { title: string; done: boolean; progress?: number }[],
};
