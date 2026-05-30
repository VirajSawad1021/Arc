/**
 * supabaseAdmin.ts — Service-role Supabase client.
 *
 * Uses SUPABASE_SERVICE_ROLE_KEY to bypass RLS and create/read data even when
 * no authenticated user session is present (e.g. during server-side agent calls).
 *
 * IMPORTANT: Never import this on the client side. Only use in Route Handlers.
 */
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ──────────────────────────────────────────────────────────────────────────────
// Admin client (singleton)
// ──────────────────────────────────────────────────────────────────────────────

let _adminClient: SupabaseClient | null = null;

export function getAdminClient(): SupabaseClient | null {
  if (_adminClient) return _adminClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  _adminClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return _adminClient;
}

export function isAdminConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Dev user (created/found automatically for unauthenticated sessions)
// ──────────────────────────────────────────────────────────────────────────────

const DEV_EMAIL = 'dev@arc.local';
const DEV_PASSWORD = 'arc-dev-2026!KV';

let _devUserId: string | null = null;

/**
 * Find or create the dev user in Supabase Auth.
 * The returned UUID is a valid `profiles.id` so FK constraints are satisfied.
 * Result is cached in process memory for the server's lifetime.
 */
export async function getDevUserId(): Promise<string | null> {
  if (_devUserId) return _devUserId;

  const admin = getAdminClient();
  if (!admin) return null;

  try {
    // 1. Try to find existing dev user
    const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existing = listData?.users?.find(u => u.email === DEV_EMAIL);
    if (existing?.id) {
      _devUserId = existing.id;
      return _devUserId;
    }

    // 2. Create dev user — triggers `handle_new_user` which inserts into profiles
    const { data, error } = await admin.auth.admin.createUser({
      email: DEV_EMAIL,
      password: DEV_PASSWORD,
      email_confirm: true,
      user_metadata: { name: 'ARC Dev User' },
    });

    if (error || !data?.user?.id) {
      console.error('[supabaseAdmin] Failed to create dev user:', error?.message);
      return null;
    }

    _devUserId = data.user.id;
    return _devUserId;
  } catch (e) {
    console.error('[supabaseAdmin] getDevUserId error:', e);
    return null;
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Unified helper — returns the best available (userId, supabase) pair
// ──────────────────────────────────────────────────────────────────────────────

interface ResolvedUser {
  userId: string | null;
  supabase: SupabaseClient | null;
  isAdmin: boolean;
}

/**
 * Returns the authenticated session user when available, otherwise falls back
 * to the service-role admin client + dev user.  Call this at the top of every
 * route handler that needs Supabase persistence.
 *
 * Returns { userId: null, supabase: null } when neither is configured.
 */
export async function getResolvedUser(sessionUserId: string | null): Promise<ResolvedUser> {
  if (sessionUserId) {
    // Real user session — use anon client (respects RLS)
    const { createServerSupabaseClient } = await import('./supabaseServer');
    return {
      userId: sessionUserId,
      supabase: await createServerSupabaseClient(),
      isAdmin: false,
    };
  }

  if (isAdminConfigured()) {
    const devId = await getDevUserId();
    if (devId) {
      return { userId: devId, supabase: getAdminClient(), isAdmin: true };
    }
  }

  return { userId: null, supabase: null, isAdmin: false };
}
