import { NextRequest } from 'next/server';
import { agentStore } from '@/lib/store';
import { ok, err } from '@/lib/api';

/** GET /api/agents — list all agents */
export async function GET() {
  return ok(agentStore.getAll());
}

/** PATCH /api/agents — toggle agent active status
 *  Body: { id: string, active: boolean }
 */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== 'string') {
    return err('Expected { id: string, active?: boolean }');
  }
  const active = typeof body.active === 'boolean' ? body.active : body.status !== 'idle';
  const updated = agentStore.updateStatus(body.id, active);
  if (!updated) return err('Agent not found', 404);
  return ok(updated);
}
