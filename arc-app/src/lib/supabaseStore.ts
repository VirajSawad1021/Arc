/**
 * supabaseStore.ts — Supabase-wired data access layer.
 *
 * Each function mirrors a store in `store.ts` but reads / writes to the
 * live Supabase database instead of the in-memory seed data.
 *
 * Import these helpers in server API routes (route.ts files) where you
 * want real persistence.  They gracefully fall back to empty arrays / null
 * when the table doesn't exist yet or there's a network error so the app
 * remains functional in development without a full DB setup.
 *
 * Usage (in an API route):
 *   import { sbTasks } from '@/lib/supabaseStore';
 *   const tasks = await sbTasks.list(userId);
 */

import { createClient } from '@/lib/supabase';

// Helper: safe Supabase query — returns data or fallback on error
async function safeQuery<T>(
  fn: () => Promise<{ data: T | null; error: unknown }>,
  fallback: T,
): Promise<T> {
  try {
    const { data, error } = await fn();
    if (error) throw error;
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export interface SBTask {
  id?: string;
  user_id: string;
  title: string;
  description?: string;
  due_date?: string;
  priority?: 'low' | 'medium' | 'high';
  status?: 'pending' | 'in_progress' | 'done';
  category?: string;
  source_agent?: string;
  metadata?: Record<string, unknown>;
  created_at?: string;
}

export const sbTasks = {
  list: async (userId: string, status?: string): Promise<SBTask[]> => {
    const supabase = createClient();
    return safeQuery(async () => {
      let q = supabase.from('tasks').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
      if (status) q = q.eq('status', status);
      return q;
    }, []);
  },

  create: async (task: Omit<SBTask, 'id' | 'created_at'>): Promise<SBTask | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('tasks').insert(task).select().single();
      return { data, error };
    }, null);
  },

  update: async (id: string, userId: string, changes: Partial<SBTask>): Promise<SBTask | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('tasks').update(changes).eq('id', id).eq('user_id', userId).select().single();
      return { data, error };
    }, null);
  },

  delete: async (id: string, userId: string): Promise<boolean> => {
    const supabase = createClient();
    const { error } = await supabase.from('tasks').delete().eq('id', id).eq('user_id', userId);
    return !error;
  },
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export interface SBNotification {
  id?: string;
  user_id: string;
  title: string;
  message: string;
  agent_id?: string;
  data?: Record<string, unknown>;
  read: boolean;
  created_at?: string;
}

export const sbNotifications = {
  list: async (userId: string, unreadOnly = false): Promise<SBNotification[]> => {
    const supabase = createClient();
    return safeQuery(async () => {
      let q = supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
      if (unreadOnly) q = q.eq('read', false);
      return q;
    }, []);
  },

  markRead: async (id: string, userId: string): Promise<boolean> => {
    const supabase = createClient();
    const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id).eq('user_id', userId);
    return !error;
  },

  markAllRead: async (userId: string): Promise<boolean> => {
    const supabase = createClient();
    const { error } = await supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
    return !error;
  },

  unreadCount: async (userId: string): Promise<number> => {
    const supabase = createClient();
    const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('read', false);
    return count ?? 0;
  },
};

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export interface SBProfile {
  id: string;
  name?: string;
  email?: string;
  role?: 'student' | 'teacher' | 'club';
  institution?: string;
  skills?: string[];
  career_goal?: string;
  avatar_url?: string;
  active?: boolean;
  created_at?: string;
}

export const sbProfiles = {
  get: async (userId: string): Promise<SBProfile | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
      return { data, error };
    }, null);
  },

  update: async (userId: string, changes: Partial<SBProfile>): Promise<SBProfile | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('profiles').update(changes).eq('id', userId).select().single();
      return { data, error };
    }, null);
  },
};

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

export interface SBGoal {
  id?: string;
  user_id: string;
  title: string;
  description?: string;
  deadline?: string;
  progress_pct?: number;
  status?: 'active' | 'completed' | 'archived';
  created_at?: string;
}

export const sbGoals = {
  list: async (userId: string): Promise<SBGoal[]> => {
    const supabase = createClient();
    return safeQuery(async () =>
      supabase.from('goals').select('*').eq('user_id', userId).eq('status', 'active').order('created_at', { ascending: false }),
    []);
  },

  create: async (goal: Omit<SBGoal, 'id' | 'created_at'>): Promise<SBGoal | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('goals').insert(goal).select().single();
      return { data, error };
    }, null);
  },

  updateProgress: async (id: string, userId: string, pct: number): Promise<boolean> => {
    const supabase = createClient();
    const { error } = await supabase.from('goals').update({ progress_pct: pct }).eq('id', id).eq('user_id', userId);
    return !error;
  },
};

// ---------------------------------------------------------------------------
// Campus Posts
// ---------------------------------------------------------------------------

export interface SBCampusPost {
  id?: string;
  author_id?: string;
  author_name?: string;
  author_role?: string;
  type: string;
  content: string;
  tags?: string[];
  likes?: number;
  comments_count?: number;
  created_at?: string;
}

export const sbCampusPosts = {
  list: async (type?: string, limit = 50): Promise<SBCampusPost[]> => {
    const supabase = createClient();
    return safeQuery(async () => {
      let q = supabase.from('campus_posts').select('*').order('created_at', { ascending: false }).limit(limit);
      if (type && type !== 'all') q = q.eq('type', type);
      return q;
    }, []);
  },

  create: async (post: Omit<SBCampusPost, 'id' | 'created_at'>): Promise<SBCampusPost | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('campus_posts').insert(post).select().single();
      return { data, error };
    }, null);
  },
};

// ---------------------------------------------------------------------------
// Orbit Profiles
// ---------------------------------------------------------------------------

export interface SBOrbitProfile {
  user_id: string;
  headline?: string;
  bio?: string;
  skills_highlight?: string[];
  looking_for?: string[];
  availability?: 'available' | 'busy' | 'open-to-opportunities';
  updated_at?: string;
}

export const sbOrbitProfiles = {
  list: async (limit = 20): Promise<SBOrbitProfile[]> => {
    const supabase = createClient();
    return safeQuery(async () =>
      supabase.from('orbit_profiles').select('*').neq('availability', 'busy').order('updated_at', { ascending: false }).limit(limit),
    []);
  },

  get: async (userId: string): Promise<SBOrbitProfile | null> => {
    const supabase = createClient();
    return safeQuery(async () => {
      const { data, error } = await supabase.from('orbit_profiles').select('*').eq('user_id', userId).single();
      return { data, error };
    }, null);
  },
};
