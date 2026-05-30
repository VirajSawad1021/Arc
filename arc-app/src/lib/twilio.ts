/**
 * Twilio WhatsApp helper — sends messages via the Twilio Messaging API.
 * No external package required; uses the REST API directly.
 *
 * Required env vars:
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
 *   TWILIO_WHATSAPP_FROM, TWILIO_WHATSAPP_TO
 */

export async function sendWhatsApp(
  message: string,
  to?: string,
): Promise<{ sid: string }> {
  const sid    = process.env.TWILIO_ACCOUNT_SID;
  const token  = process.env.TWILIO_AUTH_TOKEN;
  const from   = process.env.TWILIO_WHATSAPP_FROM;
  const target = to ?? process.env.TWILIO_WHATSAPP_TO;

  if (!sid || !token || !from || !target) {
    throw new Error('Twilio env vars not fully set');
  }

  const body = new URLSearchParams({
    From: from,
    To: target,
    Body: message,
  });

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    },
  );

  if (!res.ok) throw new Error(`Twilio error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return { sid: data.sid };
}

/** Whether Twilio is configured */
export function isTwilioConfigured(): boolean {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM &&
    process.env.TWILIO_WHATSAPP_TO
  );
}
