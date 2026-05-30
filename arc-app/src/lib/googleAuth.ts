/**
 * Shared Google OAuth2 token manager.
 * Used by Gmail, Google Calendar, Google Docs, and Google Drive helpers.
 *
 * The token.json stores the refresh_token obtained during the initial OAuth
 * consent flow. This module silently refreshes the access token when it
 * expires and persists the new one back to disk.
 *
 * Required env vars:
 *   GMAIL_TOKEN_PATH  — path to token.json (relative to cwd, default: token.json)
 *
 * Required OAuth scopes (run scripts/google-reauth.mjs once to upgrade):
 *   https://www.googleapis.com/auth/gmail.modify
 *   https://www.googleapis.com/auth/calendar
 *   https://www.googleapis.com/auth/documents
 *   https://www.googleapis.com/auth/drive.file
 */

import fs from 'fs';
import path from 'path';

export interface GoogleTokenFile {
  token?: string;           // access_token (Python-style field)
  access_token?: string;
  refresh_token: string;
  token_uri: string;
  client_id: string;
  client_secret: string;
  expiry?: string;
  scopes?: string[];
}

export function tokenFilePath(): string {
  return path.join(process.cwd(), process.env.GMAIL_TOKEN_PATH ?? 'token.json');
}

export function readTokenFile(): GoogleTokenFile {
  const raw = fs.readFileSync(tokenFilePath(), 'utf-8');
  return JSON.parse(raw);
}

export function saveTokenFile(t: GoogleTokenFile) {
  fs.writeFileSync(tokenFilePath(), JSON.stringify(t, null, 2));
}

function isExpired(t: GoogleTokenFile): boolean {
  if (!t.expiry) return true;
  return new Date(t.expiry) <= new Date(Date.now() + 60_000);
}

/** Returns a valid access token, refreshing if needed. */
export async function getGoogleAccessToken(): Promise<string> {
  let t = readTokenFile();

  const existing = t.access_token ?? t.token;
  if (existing && !isExpired(t)) return existing;

  const params = new URLSearchParams({
    client_id:     t.client_id,
    client_secret: t.client_secret,
    refresh_token: t.refresh_token,
    grant_type:    'refresh_token',
  });

  const res = await fetch(t.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (!res.ok) throw new Error(`Google token refresh failed ${res.status}: ${await res.text()}`);

  const refreshed = await res.json();
  t = {
    ...t,
    access_token: refreshed.access_token,
    token:        refreshed.access_token,
    expiry: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
  };
  saveTokenFile(t);
  return refreshed.access_token as string;
}

/** Returns true if the token file exists on disk. */
export function isGoogleConfigured(): boolean {
  try {
    return fs.existsSync(tokenFilePath());
  } catch {
    return false;
  }
}

/** Returns true if the stored token includes the given scope. */
export function hasScope(scope: string): boolean {
  try {
    const t = readTokenFile();
    const scopes: string[] = t.scopes ?? [];
    return scopes.some(s => s.includes(scope));
  } catch {
    return false;
  }
}
