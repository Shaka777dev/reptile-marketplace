import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Service-role client. BYPASSES Row Level Security — server-side only, and
 *  only for narrowly scoped jobs (payment-evidence uploads, operator invites, Stripe confirmation). */
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
