import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { ok, err } from '@/lib/api';
// Legacy in-memory fallback (used when Supabase env vars are not configured)
import { userStore, sessionStore } from '@/lib/store';

/**
 * POST /api/auth/login
 * Delegates to Supabase Auth signInWithPassword.
 * Falls back to in-memory store when NEXT_PUBLIC_SUPABASE_URL is not set.
 * Body: { email: string; password: string }
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.email || !body?.password) {
    return err('email and password are required');
  }

  // Use Supabase when properly configured
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-project')) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    if (error || !data.session) {
      return err(error?.message ?? 'Invalid credentials', 401);
    }

    return ok({
      token: data.session.access_token,
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata?.name ?? data.user.email,
        role: data.user.user_metadata?.role ?? 'student',
      },
    });
  }

  // Fallback: in-memory store (dev / demo mode)
  const user = userStore.findByEmail(body.email);
  if (!user || user.passwordHash !== body.password) {
    return err('Invalid email or password', 401);
  }
  const token = sessionStore.create(user.id);
  return ok({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}
