import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// ---------------------------------------------------------------------------
// Request rate limit (per IP, sliding one-minute window).
// Best effort: each server instance keeps its own counts in memory, so this
// stops floods and scrapers; the database limiter (logins, bookings, payment
// reports, enquiries) is the strict one that holds across all instances.
// ---------------------------------------------------------------------------
const WINDOW_MS = 60_000;
const LIMITS = { page: 600, post: 60, api: 120 } as const; // generous: tourists often share hotel Wi-Fi
const hits = new Map<string, number[]>();
let lastSweep = Date.now();

function tooMany(key: string, limit: number) {
  const now = Date.now();
  if (now - lastSweep > WINDOW_MS) {
    for (const [k, list] of hits) if (!list.length || now - list[list.length - 1] > WINDOW_MS) hits.delete(k);
    lastSweep = now;
  }
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  return list.length > limit;
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // same-origin navigations and server-to-server calls send no Origin
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const method = request.method.toUpperCase();
  const isStripeWebhook = path.startsWith("/api/stripe/webhook/");
  const ip = (request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "unknown").trim();

  // Cross-origin rules: no other website may call our API or post our forms.
  // (Stripe's webhook is server-to-server and checked by signature instead.)
  if (!isStripeWebhook && method !== "GET" && method !== "HEAD" && !sameOrigin(request)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  if (method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: { Allow: "GET, HEAD, POST" } }); // no CORS grants
  }

  const kind = path.startsWith("/api/") ? "api" : method === "GET" || method === "HEAD" ? "page" : "post";
  if (tooMany(`${kind}:${ip}`, LIMITS[kind])) {
    return new NextResponse("Too many requests. Please wait a minute and try again.", {
      status: 429,
      headers: { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // Only the dashboard and sign-in pages use the login session. Skipping the
  // session check elsewhere saves a round-trip to Supabase on every public page.
  const needsSession = path.startsWith("/manage") || path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/forgot-password");
  return needsSession ? updateSession(request) : NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
