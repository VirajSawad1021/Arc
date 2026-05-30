/**
 * scripts/google-reauth.mjs
 *
 * One-time script that opens a browser for Google OAuth consent and writes an
 * upgraded token.json with ALL required scopes.
 *
 * Usage (from arc-app/ directory):
 *   node scripts/google-reauth.mjs
 *
 * Prerequisites:
 *   • credentials.json must exist at arc-app/credentials.json
 *   • Node.js 18+
 */

import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const CREDS_PATH  = path.join(ROOT, 'credentials.json');
const TOKEN_PATH  = path.join(ROOT, 'token.json');
const REDIRECT    = 'http://localhost:4040/oauth2callback';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/drive.file',
];

// ── Load credentials ──────────────────────────────────────────────────────────
if (!fs.existsSync(CREDS_PATH)) {
  console.error(`❌ credentials.json not found at: ${CREDS_PATH}`);
  process.exit(1);
}

const creds = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf-8'));
const { client_id, client_secret, token_uri } =
  creds.installed ?? creds.web ?? {};

if (!client_id || !client_secret) {
  console.error('❌ credentials.json is missing client_id / client_secret');
  process.exit(1);
}

// ── Build auth URL ────────────────────────────────────────────────────────────
const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.searchParams.set('client_id', client_id);
authUrl.searchParams.set('redirect_uri', REDIRECT);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('scope', SCOPES.join(' '));
authUrl.searchParams.set('access_type', 'offline');
authUrl.searchParams.set('prompt', 'consent'); // force new refresh_token

console.log('\n🔐 Opening browser for Google OAuth consent...');
console.log('\nIf the browser does not open automatically, visit:\n');
console.log(authUrl.href);
console.log('\nWaiting for redirect on http://localhost:4040 ...\n');

// Open browser (best-effort across platforms)
try {
  const { execSync } = await import('child_process');
  const url = authUrl.href;
  if (process.platform === 'win32') execSync(`start "" "${url}"`);
  else if (process.platform === 'darwin') execSync(`open "${url}"`);
  else execSync(`xdg-open "${url}"`);
} catch {
  // ignore — user will copy-paste the URL
}

// ── Start local callback server ───────────────────────────────────────────────
await new Promise((resolve, reject) => {
  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, 'http://localhost:4040');
    if (reqUrl.pathname !== '/oauth2callback') return;

    const code = reqUrl.searchParams.get('code');
    if (!code) {
      res.writeHead(400);
      res.end('No code received');
      server.close();
      reject(new Error('OAuth: no code in callback'));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<h2>✅ Authorization successful! You can close this tab.</h2>');
    server.close();

    // ── Exchange code for tokens ────────────────────────────────────────────
    try {
      const tokenRes = await fetch(
        token_uri ?? 'https://oauth2.googleapis.com/token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id,
            client_secret,
            redirect_uri: REDIRECT,
            grant_type: 'authorization_code',
          }).toString(),
        },
      );

      if (!tokenRes.ok) {
        throw new Error(`Token exchange failed ${tokenRes.status}: ${await tokenRes.text()}`);
      }

      const tokenData = await tokenRes.json();
      const tokenFile = {
        access_token:  tokenData.access_token,
        token:         tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        token_uri:     token_uri ?? 'https://oauth2.googleapis.com/token',
        client_id,
        client_secret,
        expiry: new Date(Date.now() + tokenData.expires_in * 1000).toISOString(),
        scopes: SCOPES,
      };

      fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokenFile, null, 2));
      console.log(`\n✅ token.json written to: ${TOKEN_PATH}`);
      console.log('   Scopes granted:');
      SCOPES.forEach(s => console.log(`   • ${s}`));
      console.log('\nRestart the Next.js dev server to pick up the new token.\n');
      resolve(undefined);
    } catch (err) {
      reject(err);
    }
  });

  server.listen(4040, 'localhost', () => {});
  server.on('error', reject);
});
