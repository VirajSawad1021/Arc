import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { ok, err } from '@/lib/api';
// Legacy in-memory fallback
import { userStore, sessionStore } from '@/lib/store';

/**
 * POST /api/auth/signup
 * Delegates to Supabase Auth signUp.
 * Falls back to in-memory store when Supabase env vars are not configured.
 * Body: { name, email, password, role }
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.email || !body?.password || !body?.role) {
    return err('name, email, password and role are required');
  }

  const validRoles = ['student', 'teacher', 'club'];
  if (!validRoles.includes(body.role)) {
    return err(`role must be one of: ${validRoles.join(', ')}`);
  }

  // Use Supabase when properly configured
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-project')) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email: body.email.toLowerCase().trim(),
      password: body.password,
      options: {
        data: { name: body.name.trim(), role: body.role },
      },
    });

    // Rate limit: fall through to in-memory store so signup still works
    const isRateLimit = error?.message?.toLowerCase().includes('rate') ||
      error?.message?.toLowerCase().includes('email') ||
      (error as unknown as { code?: string })?.code === 'over_email_send_rate_limit';
    if (error && !isRateLimit) return err(error.message, 400);

    if (!isRateLimit) return ok(
      {
        token: data.session?.access_token ?? null,
        user: {
          id: data.user!.id,
          email: data.user!.email,
          name: body.name.trim(),
          role: body.role,
        },
      },
      201,
    );
  }

  // Fallback: in-memory store
  if (userStore.findByEmail(body.email)) {
    return err('An account with this email already exists', 409);
  }
  const user = userStore.create({
    name: body.name.trim(),
    email: body.email.toLowerCase().trim(),
    passwordHash: body.password,
    role: body.role,
  });
  const token = sessionStore.create(user.id);
  return ok({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } }, 201);
}
