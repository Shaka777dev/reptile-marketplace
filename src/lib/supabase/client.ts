"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser client (anon key + user session). Used for direct-to-storage uploads. */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    // Session lives in cookies (not localStorage); HTTPS-only on the live site.
    { cookieOptions: { sameSite: "lax", secure: typeof location !== "undefined" && location.protocol === "https:" } },
  );
}
