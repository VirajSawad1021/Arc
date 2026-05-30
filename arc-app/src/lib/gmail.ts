/**
 * Gmail REST API helper using OAuth2 tokens stored in token.json.
 * Works server-side in Next.js API routes (uses Node.js `fs`).
 *
 * Token management is delegated to @/lib/googleAuth.
 */

import { getGoogleAccessToken, isGoogleConfigured } from '@/lib/googleAuth';

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface GmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  body: string;
  labels: string[];
  unread: boolean;
}

// ---------------------------------------------------------------------------
// List messages
// ---------------------------------------------------------------------------
export async function listGmailMessages(
  maxResults = 20,
  labelIds: string[] = ['INBOX'],
  query = '',
): Promise<GmailMessage[]> {
  const token = await getGoogleAccessToken();
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  labelIds.forEach(l => params.append('labelIds', l));
  if (query) params.set('q', query);

  const listRes = await fetch(`${GMAIL_API}/messages?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!listRes.ok) throw new Error(`Gmail list error ${listRes.status}: ${await listRes.text()}`);

  const listData = await listRes.json();
  const ids: string[] = (listData.messages ?? []).map((m: { id: string }) => m.id);

  // Fetch each message in parallel (batch of max 10 for safety)
  const details = await Promise.all(
    ids.slice(0, 10).map(id =>
      fetch(`${GMAIL_API}/messages/${id}?format=full`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then(r => r.json()),
    ),
  );

  return details.map(parseMessage);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseMessage(msg: any): GmailMessage {
  const headers: { name: string; value: string }[] = msg.payload?.headers ?? [];
  const get = (name: string) =>
    headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

  // Decode body
  let body = '';
  const payload = msg.payload;
  if (payload?.body?.data) {
    body = Buffer.from(payload.body.data, 'base64').toString('utf-8');
  } else if (payload?.parts) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const textPart = payload.parts.find((p: any) => p.mimeType === 'text/plain');
    if (textPart?.body?.data) {
      body = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
    }
  }

  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: get('Subject') || '(no subject)',
    from: get('From'),
    to: get('To'),
    date: get('Date'),
    snippet: msg.snippet ?? '',
    body: body || msg.snippet,
    labels: msg.labelIds ?? [],
    unread: (msg.labelIds ?? []).includes('UNREAD'),
  };
}

// ---------------------------------------------------------------------------
// Send message
// ---------------------------------------------------------------------------
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
  from?: string;
}): Promise<string> {
  const token = await getGoogleAccessToken();

  const raw = [
    `To: ${params.to}`,
    params.from ? `From: ${params.from}` : '',
    `Subject: ${params.subject}`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    params.body,
  ]
    .filter(l => l !== '' || false)
    .join('\r\n');

  const encoded = Buffer.from(raw)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch(`${GMAIL_API}/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });

  if (!res.ok) throw new Error(`Gmail send error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.id;
}

/** Whether Gmail is configured (token file exists on disk) */
export function isGmailConfigured(): boolean {
  return isGoogleConfigured();
}
