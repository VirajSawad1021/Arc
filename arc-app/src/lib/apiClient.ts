/**
 * Client-side API helper.
 * Wraps fetch with base URL + automatic Authorization header injection.
 *
 * Auth token source priority:
 *  1. Supabase session access_token (when @supabase/ssr is configured)
 *  2. Legacy localStorage 'arc_token' (demo / in-memory store fallback)
 */
import { getSupabaseClient } from '@/lib/supabase';

const BASE = '/api';

async function getToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  // Prefer Supabase session token
  try {
    const supabase = getSupabaseClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) return session.access_token;
  } catch {
    // Supabase not configured — fall through to legacy
  }
  return localStorage.getItem('arc_token');
}

/** Legacy helpers — kept for backward compat with login/signup pages in demo mode */
export function setToken(token: string) {
  localStorage.setItem('arc_token', token);
  document.cookie = `arc_token=${token};path=/;max-age=${60 * 60 * 24 * 7}`;
}

export function clearToken() {
  localStorage.removeItem('arc_token');
  document.cookie = 'arc_token=;path=/;max-age=0';
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<{ success: boolean; data?: T; error?: string }> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  return res.json();
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: { id: string; name: string; email: string; role: string } }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    ),

  signup: (name: string, email: string, password: string, role: string) =>
    apiFetch<{ token: string; user: { id: string; name: string; email: string; role: string } }>(
      '/auth/signup',
      { method: 'POST', body: JSON.stringify({ name, email, password, role }) },
    ),

  me: () => apiFetch<{ id: string; name: string; email: string; role: string }>('/auth/me'),

  logout: () => apiFetch('/auth/logout', { method: 'POST' }),
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------
export const agentsApi = {
  list: () => apiFetch('/agents'),
  get: (id: string) => apiFetch(`/agents/${id}`),
  toggleStatus: (id: string, active: boolean) =>
    apiFetch(`/agents/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }),
  getChatHistory: (id: string) => apiFetch(`/agents/${id}/chat`),
  sendMessage: (id: string, message: string, context?: Record<string, unknown>) =>
    apiFetch(`/agents/${id}/chat`, { method: 'POST', body: JSON.stringify({ message, ...(context ? { context } : {}) }) }),
  clearChat: (id: string) => apiFetch(`/agents/${id}/chat`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
export const tasksApi = {
  list: (params?: { date?: string; completed?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.completed !== undefined) qs.set('completed', String(params.completed));
    return apiFetch(`/tasks${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  get: (id: string) => apiFetch(`/tasks/${id}`),
  create: (data: Record<string, unknown>) =>
    apiFetch('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    apiFetch(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/tasks/${id}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------------------
// Opportunities
// ---------------------------------------------------------------------------
export const opportunitiesApi = {
  list: (params?: { type?: string; minMatch?: number }) => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set('type', params.type);
    if (params?.minMatch) qs.set('minMatch', String(params.minMatch));
    return apiFetch(`/opportunities${qs.toString() ? '?' + qs.toString() : ''}`);
  },
};

// ---------------------------------------------------------------------------
// Campus Posts
// ---------------------------------------------------------------------------
export const campusPostsApi = {
  list: (type?: string) => apiFetch(`/campus-posts${type ? '?type=' + type : ''}`),
  create: (data: Record<string, unknown>) =>
    apiFetch('/campus-posts', { method: 'POST', body: JSON.stringify(data) }),
};

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
export const analyticsApi = {
  get: () => apiFetch('/analytics'),
};

// ---------------------------------------------------------------------------
// Flashcards
// ---------------------------------------------------------------------------
export const flashcardsApi = {
  listDecks: () => apiFetch('/flashcards'),
};
