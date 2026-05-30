import { NextRequest } from 'next/server';
import { agentStore } from '@/lib/store';
import { ok, err } from '@/lib/api';

/** GET /api/agents/[id] */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = agentStore.getById(id);
  if (!agent) return err('Agent not found', 404);
  return ok(agent);
}

/** PATCH /api/agents/[id] — update active status
 *  Body: { active: boolean } OR { status: 'active'|'idle'|'running' }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return err('Request body required');
  const active = typeof body.active === 'boolean' ? body.active : body.status !== 'idle';
  const updated = agentStore.updateStatus(id, active);
  if (!updated) return err('Agent not found', 404);
  return ok(updated);
}
