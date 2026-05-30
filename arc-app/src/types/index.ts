export type UserRole = 'student' | 'teacher' | 'club' | 'alumni' | 'recruiter';

export type AgentType =
  | 'study'
  | 'exam'
  | 'wellness'
  | 'opportunity'
  | 'goal'
  | 'skill'
  | 'grade'
  | 'achievement'
  | 'teacher'
  | 'club'
  | 'research';

export interface Agent {
  id: AgentType;
  name: string;
  emoji: string;
  color: string;
  bgColor: string;
  description: string;
  status: 'active' | 'idle' | 'running';
  lastRun: string;
  tasksGenerated: number;
}

export interface PlannerTask {
  id: string;
  date: string; // ISO date
  time: string; // "09:00"
  title: string;
  description?: string;
  duration: number; // minutes
  agent: AgentType | 'manual';
  subject?: string;
  completed: boolean;
  isRestBlock?: boolean;
  isNew?: boolean;
  priority?: 'urgent-important' | 'important' | 'urgent' | 'neither';
}

export interface AgentActivity {
  id: string;
  agent: AgentType;
  action: string;
  timestamp: string;
  details?: string;
}

export interface FlashcardDeck {
  id: string;
  subject: string;
  totalCards: number;
  dueToday: number;
  newToday: number;
  agentGenerated: boolean;
  lastStudied?: string;
}

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  difficulty?: 'again' | 'hard' | 'good' | 'easy';
  nextDue?: string;
}

export interface Opportunity {
  id: string;
  name: string;
  type: 'scholarship' | 'fellowship' | 'hackathon' | 'internship' | 'research' | 'mentorship';
  provider: string;
  deadline: string;
  matchScore: number;
  matchReason: string;
  status: 'new' | 'viewed' | 'interested' | 'meeting_scheduled';
  description: string;
}

export interface CognitiveDimension {
  name: string;
  icon: string;
  leftLabel: string;
  rightLabel: string;
  value: number; // 0–100
  description: string;
  agentUsage: string;
  dataPoints: number;
}

export interface CampusPost {
  id: string;
  authorName: string;
  authorRole: 'student' | 'teacher' | 'club' | 'alumni';
  authorAvatar?: string;
  agentPosted: boolean;
  content: string;
  type: 'project' | 'research' | 'event' | 'opportunity' | 'announcement' | 'advice';
  tags: string[];
  timestamp: string;
  actions?: string[];
  skillsNeeded?: string[];
  eventDate?: string;
  rsvpCount?: number;
}

export interface MatchCard {
  id: string;
  opportunity: Opportunity;
  receivedAt: string;
}

export interface WellnessState {
  cognitiveLoad: 'low' | 'moderate' | 'high' | 'critical';
  burnoutRisk: number; // 0–100
  message: string;
  lastRestBlock?: string;
}

export interface StudySession {
  id: string;
  number: number;
  taskTitle: string;
  subject: string;
  duration: number;
  completedAt: string;
}

export interface Email {
  id: string;
  from: string;
  subject: string;
  preview: string;
  fullContent: string;
  timestamp: string;
  urgency: 'critical' | 'important' | 'low';
  category?: 'action' | 'read' | 'delegate' | 'archive';
  agentDraft?: string;
  read: boolean;
}
