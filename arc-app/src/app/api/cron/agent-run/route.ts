/**
 * /api/cron/agent-run
 *
 * Triggers the Python LangGraph orchestrator for background intelligence:
 *  - Morning briefings, burnout detection, cross-agent state analysis.
 *
 * Usage:
 *   • Vercel Cron           → GET  /api/cron/agent-run  (Authorization: Bearer <CRON_SECRET>)
 *   • Manual / dev trigger  → POST /api/cron/agent-run  (body: { user_id?, trigger? })
 *
 * vercel.json example:
 *   { "crons": [{ "path": "/api/cron/agent-run", "schedule": "0 7 * * *" }] }
 */
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const PYTHON_BACKEND =
  process.env.PYTHON_BACKEND_URL ?? "http://localhost:8000";

const CRON_SECRET = process.env.CRON_SECRET ?? "";

// Service-role Supabase client (for reading all user IDs)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isAuthorized(req: NextRequest): boolean {
  if (!CRON_SECRET) return true; // no secret configured → allow in dev
  const header = req.headers.get("authorization") ?? "";
  return header === `Bearer ${CRON_SECRET}`;
}

async function getAllUserIds(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id");
  if (error || !data) return [];
  return data.map((row: { id: string }) => row.id);
}

async function runAgentForUser(
  userId: string,
  trigger: string = "full_run"
): Promise<{ user_id: string; ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${PYTHON_BACKEND}/agents/all/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, trigger }),
      // Don't wait forever — 30 s timeout per user
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const text = await res.text();
      return { user_id: userId, ok: false, error: text };
    }
    return { user_id: userId, ok: true };
  } catch (err) {
    return { user_id: userId, ok: false, error: String(err) };
  }
}

// ---------------------------------------------------------------------------
// GET — Vercel Cron calls this
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userIds = await getAllUserIds();
  if (!userIds.length) {
    return NextResponse.json({ message: "No users found", ran: 0 });
  }

  // Run agents for all users in parallel (fire-and-forget style on Vercel edge)
  const results = await Promise.all(
    userIds.map((id) => runAgentForUser(id, "full_run"))
  );

  const succeeded = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);

  console.log(`[cron/agent-run] ran=${succeeded}/${userIds.length}`, { failed });

  return NextResponse.json({
    ran: succeeded,
    total: userIds.length,
    failed: failed.length > 0 ? failed : undefined,
  });
}

// ---------------------------------------------------------------------------
// POST — manual trigger (dev / admin console)
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { user_id?: string; trigger?: string } = {};
  try {
    body = await req.json();
  } catch {
    // empty body is fine
  }

  const trigger = body.trigger ?? "full_run";

  if (body.user_id) {
    // Single-user run
    const result = await runAgentForUser(body.user_id, trigger);
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  }

  // All users
  const userIds = await getAllUserIds();
  if (!userIds.length) {
    return NextResponse.json({ message: "No users found", ran: 0 });
  }

  const results = await Promise.all(
    userIds.map((id) => runAgentForUser(id, trigger))
  );
  const succeeded = results.filter((r) => r.ok).length;

  return NextResponse.json({
    ran: succeeded,
    total: userIds.length,
    results,
  });
}
