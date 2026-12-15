import { createServerClient } from "@supabase/ssr";

/** Session cookies: HTTPS-only in production and never sent on cross-site requests that change things. */
const COOKIE_HARDENING = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
import { cookies } from "next/headers";

/** Supabase client for Server Components, Server Actions and Route Handlers.
 *  Runs as the signed-in user (or anon), so Row Level Security applies. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, { ...options, ...COOKIE_HARDENING }));
          } catch {
            // Called from a Server Component: middleware refreshes the session instead.
          }
        },
      },
    },
  );
}
