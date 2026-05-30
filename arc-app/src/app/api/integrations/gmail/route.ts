/**
 * /api/integrations/gmail
 *
 * GET ?max=20&label=INBOX&q=<query>  → list messages
 * POST { to, subject, body }          → send a message
 */
import { NextRequest } from 'next/server';
import { listGmailMessages, sendGmailMessage, isGmailConfigured } from '@/lib/gmail';
import { ok, err } from '@/lib/api';

export async function GET(req: NextRequest) {
  if (!isGmailConfigured()) return err('Gmail not configured', 503);

  const max    = Math.min(Number(req.nextUrl.searchParams.get('max')   ?? '20'), 50);
  const label  = req.nextUrl.searchParams.get('label') ?? 'INBOX';
  const query  = req.nextUrl.searchParams.get('q') ?? '';

  try {
    const messages = await listGmailMessages(max, [label], query);
    return ok({ messages });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Gmail list failed', 500);
  }
}

export async function POST(req: NextRequest) {
  if (!isGmailConfigured()) return err('Gmail not configured', 503);

  const body = await req.json().catch(() => null);
  if (!body?.to || !body?.subject || !body?.body) {
    return err('Expected { to, subject, body }');
  }

  try {
    const id = await sendGmailMessage({ to: body.to, subject: body.subject, body: body.body });
    return ok({ sent: true, id });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Gmail send failed', 500);
  }
}
