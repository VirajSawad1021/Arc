/**
 * POST /api/integrations/whatsapp
 * Body: { message: string, to?: string }
 * Sends a WhatsApp message via Twilio.
 */
import { NextRequest } from 'next/server';
import { sendWhatsApp, isTwilioConfigured } from '@/lib/twilio';
import { ok, err } from '@/lib/api';

export async function POST(req: NextRequest) {
  if (!isTwilioConfigured()) return err('Twilio not configured', 503);

  const body = await req.json().catch(() => null);
  if (!body?.message) return err('Expected { message: string, to?: string }');

  try {
    const result = await sendWhatsApp(body.message, body.to);
    return ok({ sent: true, ...result });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'WhatsApp send failed', 500);
  }
}
