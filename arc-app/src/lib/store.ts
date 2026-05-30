/**
 * In-memory server-side store.
 * Acts as the "database" layer during development.
 * All mutations are reflected immediately within the Node.js process lifetime.
 * Swap individual sections for real DB calls (Postgres/Prisma, Firebase, etc.) later.
 */

import {
  Agent,
  AgentActivity,
  PlannerTask,
  Opportunity,
  CampusPost,
  Email,
  FlashcardDeck,
  Flashcard,
  StudySession,
  WellnessState,
  CognitiveDimension,
} from '@/types';
import {
  AGENTS as SEED_AGENTS,
  PLANNER_TASKS as SEED_TASKS,
  AGENT_ACTIVITY as SEED_ACTIVITY,
  OPPORTUNITIES as SEED_OPPS,
  CAMPUS_POSTS as SEED_POSTS,
  EMAILS as SEED_EMAILS,
  FLASHCARD_DECKS as SEED_DECKS,
  FLASHCARDS as SEED_CARDS,
  STUDY_SESSIONS as SEED_SESSIONS,
  WELLNESS_STATE as SEED_WELLNESS,
  COGNITIVE_DIMENSIONS as SEED_DIMENSIONS,
  WEEKLY_STATS as SEED_WEEKLY_STATS,
  DEADLINES as SEED_DEADLINES,
  GOAL_PROGRESS as SEED_GOAL_PROGRESS,
} from '@/lib/data';

// ---------------------------------------------------------------------------
// User store (minimal — no password hashing in this demo)
// ⚠️  WARNING: This is a LOCAL DEVELOPMENT fallback only.
//    Passwords are NOT hashed. This store is NEVER used when Supabase is
//    configured. Do NOT deploy this to production.
// ---------------------------------------------------------------------------

/** Placeholder value — demo users bypass real auth via Supabase. */
const DEMO_PASSWORD_PLACEHOLDER = '__demo_no_real_auth__';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string; // Not a real hash — demo-only placeholder
  role: 'student' | 'teacher' | 'club';
  createdAt: string;
}

let users: StoredUser[] = [
  {
    id: 'u1',
    email: 'student@arc.ai',
    name: 'Viraj Sharma',
    passwordHash: DEMO_PASSWORD_PLACEHOLDER,
    role: 'student',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u2',
    email: 'teacher@arc.ai',
    name: 'Dr. Aisha Patel',
    passwordHash: DEMO_PASSWORD_PLACEHOLDER,
    role: 'teacher',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u3',
    email: 'club@arc.ai',
    name: 'AI Club President',
    passwordHash: DEMO_PASSWORD_PLACEHOLDER,
    role: 'club',
    createdAt: new Date().toISOString(),
  },
];

export const userStore = {
  findByEmail: (email: string) => users.find(u => u.email === email) ?? null,
  findById: (id: string) => users.find(u => u.id === id) ?? null,
  create: (data: Omit<StoredUser, 'id' | 'createdAt'>): StoredUser => {
    const user: StoredUser = {
      ...data,
      id: `u${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    return user;
  },
};

// ---------------------------------------------------------------------------
// Sessions (token → userId)
// ---------------------------------------------------------------------------
const sessions = new Map<string, string>(); // token → userId

export const sessionStore = {
  create: (userId: string): string => {
    const token = `arc_${userId}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    sessions.set(token, userId);
    return token;
  },
  verify: (token: string): string | null => sessions.get(token) ?? null,
  revoke: (token: string) => sessions.delete(token),
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------
let agents: Agent[] = structuredClone(SEED_AGENTS);

export const agentStore = {
  getAll: () => agents,
  getById: (id: string) => agents.find(a => a.id === id) ?? null,
  updateStatus: (id: string, active: boolean): Agent | null => {
    const idx = agents.findIndex(a => a.id === id);
    if (idx === -1) return null;
    agents[idx] = { ...agents[idx], status: active ? 'active' : 'idle' };
    return agents[idx];
  },
};

// ---------------------------------------------------------------------------
// Chat messages (per agent session — in-memory, not persisted across restarts)
// ---------------------------------------------------------------------------
export interface ChatMessage {
  id: string;
  agentId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const chatHistory = new Map<string, ChatMessage[]>(); // agentId → messages[]

export const chatStore = {
  getHistory: (agentId: string): ChatMessage[] => chatHistory.get(agentId) ?? [],
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage => {
    const full: ChatMessage = {
      ...msg,
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    const history = chatHistory.get(msg.agentId) ?? [];
    history.push(full);
    chatHistory.set(msg.agentId, history);
    return full;
  },
  clearHistory: (agentId: string) => chatHistory.delete(agentId),
};

// ---------------------------------------------------------------------------
// Tasks (Planner)
// ---------------------------------------------------------------------------
let tasks: PlannerTask[] = structuredClone(SEED_TASKS);

export const taskStore = {
  getAll: (userId?: string) => (userId ? tasks.filter(t => !('userId' in t) || (t as any).userId === userId) : tasks),
  getById: (id: string) => tasks.find(t => t.id === id) ?? null,
  create: (data: Omit<PlannerTask, 'id'>): PlannerTask => {
    const task: PlannerTask = { ...data, id: `task_${Date.now()}` };
    tasks.push(task);
    return task;
  },
  update: (id: string, data: Partial<PlannerTask>): PlannerTask | null => {
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...data };
    return tasks[idx];
  },
  delete: (id: string): boolean => {
    const prev = tasks.length;
    tasks = tasks.filter(t => t.id !== id);
    return tasks.length < prev;
  },
};

// ---------------------------------------------------------------------------
// Opportunities
// ---------------------------------------------------------------------------
let opportunities: Opportunity[] = structuredClone(SEED_OPPS);

export const opportunityStore = {
  get:     ()               => opportunities,
  getAll:  ()               => opportunities,
  getById: (id: string)     => opportunities.find(o => o.id === id) ?? null,
  update:  (id: string, patch: Partial<(typeof opportunities)[number]>) => {
    const idx = opportunities.findIndex(o => o.id === id);
    if (idx !== -1) opportunities[idx] = { ...opportunities[idx], ...patch };
    return opportunities[idx] ?? null;
  },
  remove:  (id: string)     => { opportunities = opportunities.filter(o => o.id !== id); },
};

// ---------------------------------------------------------------------------
// Campus posts
// ---------------------------------------------------------------------------
let campusPosts: CampusPost[] = structuredClone(SEED_POSTS);

export const campusPostStore = {
  getAll: (type?: string) => (type && type !== 'all' ? campusPosts.filter(p => p.type === type) : campusPosts),
  create: (data: Omit<CampusPost, 'id'>): CampusPost => {
    const post: CampusPost = { ...data, id: `post_${Date.now()}` };
    campusPosts.unshift(post);
    return post;
  },
};

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------
let emails: Email[] = structuredClone(SEED_EMAILS);

export const emailStore = {
  getAll: () => emails,
  getById: (id: string) => emails.find(e => e.id === id) ?? null,
  updateCategory: (id: string, category: Email['category']): Email | null => {
    const idx = emails.findIndex(e => e.id === id);
    if (idx === -1) return null;
    emails[idx] = { ...emails[idx], category };
    return emails[idx];
  },
};

// ---------------------------------------------------------------------------
// Flashcards
// ---------------------------------------------------------------------------
const flashcardDecks: FlashcardDeck[] = structuredClone(SEED_DECKS);
const flashcards: Flashcard[] = structuredClone(SEED_CARDS);

export const flashcardStore = {
  getDecks: () => flashcardDecks,
  getDeckById: (id: string) => flashcardDecks.find(d => d.id === id) ?? null,
  getCardsForDeck: (deckId: string) => flashcards.filter(c => c.deckId === deckId),
  createDeck: (data: Omit<FlashcardDeck, 'id'>): FlashcardDeck => {
    const deck: FlashcardDeck = { ...data, id: `deck_${Date.now()}` };
    flashcardDecks.push(deck);
    return deck;
  },
  addCard: (data: Omit<Flashcard, 'id'>): Flashcard => {
    const card: Flashcard = { ...data, id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
    flashcards.push(card);
    const deck = flashcardDecks.find(d => d.id === data.deckId);
    if (deck) deck.totalCards = (deck.totalCards ?? 0) + 1;
    return card;
  },
};

// ---------------------------------------------------------------------------
// Analytics / Stats
// ---------------------------------------------------------------------------
export const analyticsStore = {
  getWeeklyStats: () => SEED_WEEKLY_STATS,
  getDeadlines: () => SEED_DEADLINES,
  getGoalProgress: () => SEED_GOAL_PROGRESS,
  getStudySessions: () => structuredClone(SEED_SESSIONS),
  getCognitiveDimensions: () => structuredClone(SEED_DIMENSIONS),
  getWellnessState: (): WellnessState => structuredClone(SEED_WELLNESS),
  getAgentActivity: () => structuredClone(SEED_ACTIVITY),
};
