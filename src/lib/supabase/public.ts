import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Anonymous client for public pages (operator pages, tours, availability,
 * customer receipts). It never reads login cookies, so pages can be cached
 * and it is never affected by someone's expired dashboard session.
 * Row Level Security still applies (anon role).
 */
let client: ReturnType<typeof createSupabaseClient> | null = null;
export function createPublicClient() {
  client ??= createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
