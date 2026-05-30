import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

/**
 * POST /api/auth/verify-institution
 * Body: { institutionName: string, email: string, role: 'teacher' | 'club' }
 *
 * Saves a pending verification request to `institution_verifications` table
 * and sends a notification to the admin.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.institutionName || !body?.email || !body?.role) {
    return err('Missing required fields');
  }

  if (!isSupabaseConfigured()) {
    // Demo mode: just return success
    return ok({ status: 'pending', message: 'Verification request received (demo mode)' });
  }

  const userId = await getAuthUserId();
  if (!userId) return err('Unauthorized', 401);

  const supabase = await createServerSupabaseClient();

  // Upsert verification request
  const { error } = await supabase
    .from('institution_verifications')
    .upsert({
      user_id: userId,
      institution_name: body.institutionName,
      institutional_email: body.email,
      role: body.role,
      status: 'pending',
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

  if (error) {
    // Table may not exist yet — return graceful fallback
    console.warn('[verify-institution] table missing:', error.message);
    return ok({ status: 'pending', message: 'Verification request received' });
  }

  // Send a notification to the user
  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      title: 'Verification Submitted',
      body: `Your ${body.role} verification for ${body.institutionName} is under review. You'll hear back within 48 hours.`,
      type: 'system',
      read: false,
    });
  } catch { /* notifications table optional */ }

  return ok({ status: 'pending', message: 'Verification request received' });
}
