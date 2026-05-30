import { NextRequest } from 'next/server';
import { emailStore } from '@/lib/store';
import { ok, err } from '@/lib/api';

/** GET /api/emails/[id] */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = emailStore.getById(id);
  if (!email) return err('Email not found', 404);
  return ok(email);
}

/** PATCH /api/emails/[id] — update category
 *  Body: { category: 'action' | 'read' | 'delegate' | 'archive' }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || !body.category) return err('category required');
  const updated = emailStore.updateCategory(id, body.category);
  if (!updated) return err('Email not found', 404);
  return ok(updated);
}
