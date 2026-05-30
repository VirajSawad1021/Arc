import { NextRequest } from 'next/server';
import { emailStore } from '@/lib/store';
import { ok, err } from '@/lib/api';

/** GET /api/emails — list all emails */
export async function GET() {
  return ok(emailStore.getAll());
}
