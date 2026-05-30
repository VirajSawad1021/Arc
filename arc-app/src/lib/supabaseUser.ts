/**
 * supabaseUser.ts
 *
 * Server-side helper — extract the authenticated user's ID from the
 * Supabase session cookie.  Use only in Route Handlers / Server Components.
 *
 * Returns `null` when Supabase is not configured or the user is not logged in.
 */
import { createServerSupabaseClient } from './supabaseServer';

/** Is true when env vars are set and look real (not the placeholder values). */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return !!url && !url.includes('your-project');
}

/**
 * Get the authenticated user's ID from the Supabase session.
 * Returns null if not authenticated or Supabase is not configured.
 */
export async function getAuthUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}
