/**
 * Google Calendar REST API helper.
 * Supports creating events with optional Google Meet links.
 *
 * Required: Google OAuth token with scope
 *   https://www.googleapis.com/auth/calendar
 *
 * Run `node scripts/google-reauth.mjs` once to add the Calendar scope.
 */

import { getGoogleAccessToken, hasScope } from '@/lib/googleAuth';

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

export interface CalendarEventParams {
  title: string;
  startIso: string;      // ISO 8601, e.g. "2024-09-20T15:00:00"
  endIso: string;        // ISO 8601, e.g. "2024-09-20T16:00:00"
  timeZone?: string;
  description?: string;
  addMeetLink?: boolean;
}

export interface CalendarEventResult {
  id: string;
  htmlLink: string;
  meetLink?: string;
}

export interface CalendarEventSummary {
  id: string;
  title: string;
  start: string;
  end: string;
  htmlLink: string;
  meetLink?: string;
}

/** Create a Google Calendar event (optionally with a Meet link). */
export async function createCalendarEvent(
  params: CalendarEventParams,
): Promise<CalendarEventResult> {
  const token = await getGoogleAccessToken();
  const tz = params.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body: Record<string, any> = {
    summary: params.title,
    description: params.description ?? '',
    start: { dateTime: params.startIso, timeZone: tz },
    end:   { dateTime: params.endIso,   timeZone: tz },
  };

  const queryParams = new URLSearchParams({ sendUpdates: 'none' });
  if (params.addMeetLink) {
    body.conferenceData = {
      createRequest: {
        requestId: `arc-${Date.now()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
    queryParams.set('conferenceDataVersion', '1');
  }

  const res = await fetch(
    `${CALENDAR_API}/calendars/primary/events?${queryParams}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) throw new Error(`Calendar create error ${res.status}: ${await res.text()}`);

  const data = await res.json();
  const meetLink =
    data.conferenceData?.entryPoints?.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (ep: any) => ep.entryPointType === 'video',
    )?.uri;

  return { id: data.id, htmlLink: data.htmlLink, meetLink };
}

/** List upcoming events for the next N days (default: 7). */
export async function listUpcomingEvents(
  days = 7,
): Promise<CalendarEventSummary[]> {
  const token = await getGoogleAccessToken();
  const now = new Date();
  const future = new Date(now.getTime() + days * 86_400_000);

  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: future.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '20',
  });

  const res = await fetch(`${CALENDAR_API}/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) throw new Error(`Calendar list error ${res.status}: ${await res.text()}`);

  const data = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.items ?? []).map((ev: any) => ({
    id: ev.id,
    title: ev.summary ?? '(no title)',
    start: ev.start?.dateTime ?? ev.start?.date ?? '',
    end:   ev.end?.dateTime   ?? ev.end?.date   ?? '',
    htmlLink: ev.htmlLink,
    meetLink: ev.conferenceData?.entryPoints?.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (ep: any) => ep.entryPointType === 'video',
    )?.uri,
  }));
}

/** Returns true if the stored Google token has the Calendar scope. */
export function isCalendarConfigured(): boolean {
  return hasScope('calendar');
}
