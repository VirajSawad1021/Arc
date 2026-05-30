import { NextRequest } from 'next/server';
import { opportunityStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured } from '@/lib/supabaseUser';
import { getOpenAIClient } from '@/lib/openai';

/** Generate a text-embedding-3-small embedding for a query string */
async function embedQuery(text: string): Promise<number[] | null> {
  try {
    if (!process.env.OPENAI_API_KEY) return null;
    const openai = getOpenAIClient();
    const res = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
      dimensions: 1536,
    });
    return res.data[0]?.embedding ?? null;
  } catch {
    return null;
  }
}

/** GET /api/opportunities — list or semantic-search opportunities
 *
 *  Query params:
 *    ?type=internship|research|competition|fellowship
 *    ?minMatch=80          (int, filter by matchScore)
 *    ?q=<freetext>         (semantic search via pgvector — requires Supabase + OpenAI)
 *    ?limit=20             (default 20)
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type     = searchParams.get('type');
  const minMatch = parseInt(searchParams.get('minMatch') ?? '0', 10);
  const q        = searchParams.get('q')?.trim();
  const limit    = parseInt(searchParams.get('limit') ?? '20', 10);

  // ── pgvector semantic search path ─────────────────────────────────────
  if (q && isSupabaseConfigured() && process.env.OPENAI_API_KEY) {
    const embedding = await embedQuery(q);
    if (embedding) {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase.rpc('match_opportunities', {
        query_embedding:  embedding,
        match_threshold:  0.5,
        match_count:      limit,
      });

      if (!error && data) {
        // Optionally filter by type
        const results = type ? data.filter((o: any) => o.type === type) : data;
        // Attach a rounded similarity % as matchScore for the frontend
        const enriched = results.map((o: any) => ({
          ...o,
          matchScore: Math.round((o.similarity ?? 0) * 100),
        }));
        return ok(enriched);
      }
      // Fall through to in-memory if RPC fails
    }
  }

  // ── Supabase DB list path (no semantic search) ────────────────────────
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from('opportunities').select('*').limit(limit);
    if (type) query = query.eq('type', type);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (!error && data && data.length > 0) return ok(data);
    // Fall through if table is empty (not yet seeded)
  }

  // ── In-memory fallback ────────────────────────────────────────────────
  let opps = opportunityStore.getAll();
  if (type)       opps = opps.filter(o => o.type === type);
  if (minMatch)   opps = opps.filter(o => o.matchScore >= minMatch);
  if (q) {
    // Simple keyword filter as fallback when pgvector is unavailable
    const lq = q.toLowerCase();
    opps = opps.filter(o =>
      o.name.toLowerCase().includes(lq) ||
      o.description?.toLowerCase().includes(lq) ||
      o.provider?.toLowerCase().includes(lq)
    );
  }
  return ok(opps);
}

/** POST /api/opportunities — get single opportunity by id */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || !body.id) return err('id required');

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('opportunities').select('*').eq('id', body.id).single();
    if (!error && data) return ok(data);
  }

  const opp = opportunityStore.getById(body.id);
  if (!opp) return err('Opportunity not found', 404);
  return ok(opp);
}
