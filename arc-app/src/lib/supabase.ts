/**
 * Supabase browser client — use in 'use client' components.
 *
 * Docs: https://supabase.com/docs/reference/javascript/initializing
 *
 * Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
 */
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

/** Singleton for use outside React (apiClient.ts etc.) */
let _client: ReturnType<typeof createClient> | null = null;
export function getSupabaseClient() {
  if (!_client) _client = createClient();
  return _client;
}

/**
 * Returns true when the Supabase env vars are set and not the placeholder values.
 * Safe to call from any context (client or server).
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return !!url && !url.includes('your-project');
}
