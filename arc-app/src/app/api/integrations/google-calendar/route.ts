import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import fs from 'fs';
import path from 'path';

const CREDENTIALS_PATH = path.join(process.cwd(), '..', 'credentials.json');
const TOKEN_PATH = path.join(process.cwd(), '..', 'token.json');
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar';

function getOAuthClient() {
  const creds = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const { client_id, client_secret, redirect_uris } = creds.installed;
  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

function loadToken(client: InstanceType<typeof google.auth.OAuth2>) {
  if (!fs.existsSync(TOKEN_PATH)) return false;
  const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
  client.setCredentials(token);
  return token;
}

/** GET /api/integrations/google-calendar/auth — returns auth URL for calendar scope */
export async function GET() {
  try {
    const client = getOAuthClient();
    const authUrl = client.generateAuthUrl({
      access_type: 'offline',
      scope: [CALENDAR_SCOPE],
      prompt: 'consent',
    });
    return NextResponse.json({ authUrl });
  } catch {
    return NextResponse.json({ error: 'Failed to generate auth URL' }, { status: 500 });
  }
}

/**
 * POST /api/integrations/google-calendar
 * Body: { date?: string }  (ISO date, defaults to today)
 * Syncs planner tasks for that date to Google Calendar.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const date: string = body.date ?? new Date().toISOString().slice(0, 10);

    const client = getOAuthClient();
    const token = loadToken(client);

    if (!token) {
      return NextResponse.json(
        { error: 'NOT_AUTHED', message: 'No token file found. Please authenticate first.' },
        { status: 401 }
      );
    }

    // Check if token has calendar scope
    const scopes: string[] = token.scopes ?? [];
    if (!scopes.includes(CALENDAR_SCOPE)) {
      const authUrl = client.generateAuthUrl({
        access_type: 'offline',
        scope: [CALENDAR_SCOPE],
        prompt: 'consent',
      });
      return NextResponse.json(
        { error: 'MISSING_SCOPE', message: 'Calendar permission required. Please re-authorize.', authUrl },
        { status: 401 }
      );
    }

    // Refresh token if needed
    const { credentials } = await client.refreshAccessToken();
    client.setCredentials(credentials);
    fs.writeFileSync(TOKEN_PATH, JSON.stringify({ ...token, ...credentials }));

    // Fetch tasks for the date from Supabase
    const supabase = await createServerSupabaseClient();
    const { data: tasks, error: dbErr } = await supabase
      .from('planner_tasks')
      .select('*')
      .eq('date', date)
      .eq('is_rest_block', false);

    if (dbErr) {
      return NextResponse.json({ error: 'DB error', message: dbErr.message }, { status: 500 });
    }
    if (!tasks?.length) {
      return NextResponse.json({ message: 'No tasks found for this date', synced: 0 });
    }

    const calendar = google.calendar({ version: 'v3', auth: client });
    const results: string[] = [];

    for (const task of tasks) {
      const [h, m] = (task.time ?? '09:00').split(':').map(Number);
      const start = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
      const end = new Date(start.getTime() + (task.duration ?? 60) * 60_000);

      const event = {
        summary: task.title,
        description: `Subject: ${task.subject ?? ''}\nAgent: ${task.agent ?? 'Manual'}\nARC Planner task`,
        start: { dateTime: start.toISOString(), timeZone: 'local' },
        end: { dateTime: end.toISOString(), timeZone: 'local' },
        colorId: task.agent === 'study' ? '9' : task.agent === 'wellness' ? '2' : '7',
      };

      const res = await calendar.events.insert({ calendarId: 'primary', requestBody: event });
      results.push(res.data.id ?? 'unknown');
    }

    return NextResponse.json({ message: 'Synced successfully', synced: results.length, eventIds: results });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: 'Sync failed', message: msg }, { status: 500 });
  }
}
