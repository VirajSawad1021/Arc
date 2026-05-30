import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { ok, err } from '@/lib/api';
// Legacy fallback
import { sessionStore, userStore } from '@/lib/store';
import { getBearerToken } from '@/lib/api';

/**
 * GET /api/auth/me
 * Returns the authenticated user. Tries Supabase session first, then
 * falls back to legacy Bearer token if Supabase is not configured.
 */
export async function GET(req: NextRequest) {
  // Use Supabase when properly configured
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-project')) {
    const supabase = await createServerSupabaseClient();

    // Try cookie-based session first (set by SSR middleware)
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      return ok({
        id: user.id,
        email: user.email,
        name: user.user_metadata?.name ?? user.email,
        role: user.user_metadata?.role ?? 'student',
      });
    }

    // Fallback: Bearer token passed manually
    const token = getBearerToken(req);
    if (token) {
      const { data: tokenData } = await supabase.auth.getUser(token);
      if (tokenData.user) {
        return ok({
          id: tokenData.user.id,
          email: tokenData.user.email,
          name: tokenData.user.user_metadata?.name ?? tokenData.user.email,
          role: tokenData.user.user_metadata?.role ?? 'student',
        });
      }
    }
    return err('Not authenticated', 401);
  }

  // Legacy fallback: in-memory sessions
  const token = getBearerToken(req);
  if (!token) return err('No token provided', 401);
  const userId = sessionStore.verify(token);
  if (!userId) return err('Invalid or expired token', 401);
  const user = userStore.findById(userId);
  if (!user) return err('User not found', 404);
  return ok({ id: user.id, name: user.name, email: user.email, role: user.role });
}

/**
 * POST /api/auth/logout
 */
export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-project')) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  } else {
    const token = getBearerToken(req);
    if (token) sessionStore.revoke(token);
  }
  return ok({ loggedOut: true });
}
