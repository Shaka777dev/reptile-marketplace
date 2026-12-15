import { createServerClient } from "@supabase/ssr";

/** Session cookies: HTTPS-only in production and never sent on cross-site requests that change things. */
const COOKIE_HARDENING = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
import { NextResponse, type NextRequest } from "next/server";

/** Refreshes the auth session cookie and blocks unauthenticated access to
 *  private areas. Role checks happen again server-side and in RLS. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, { ...options, ...COOKIE_HARDENING }));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPrivate = path.startsWith("/manage");
  if (isPrivate && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }

  return response;
}
