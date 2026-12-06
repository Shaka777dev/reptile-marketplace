import "server-only";

/**
 * Minimal Stripe REST client (no SDK). Every call uses the OPERATOR's own
 * restricted key, so money goes straight into the operator's Stripe account.
 *
 * Restricted key permissions the operator must grant:
 *   Checkout Sessions: Write   (create + read sessions)
 *   PaymentIntents:    Read    (optional, for reconciliation)
 */
const API = "https://api.stripe.com/v1";

export class StripeError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

function encode(params: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (typeof item === "object" && item !== null) out.push(...encode(item as Record<string, unknown>, `${key}[${i}]`));
        else out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`);
      });
    } else if (typeof v === "object") {
      out.push(...encode(v as Record<string, unknown>, key));
    } else {
      out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
  }
  return out;
}

async function stripeRequest<T>(secretKey: string, method: "GET" | "POST", path: string, params?: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  const body = params ? encode(params).join("&") : undefined;
  const url = method === "GET" && body ? `${API}${path}?${body}` : `${API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } } & T;
  if (!res.ok) throw new StripeError(json.error?.message ?? `Stripe error ${res.status}`, res.status, json.error?.code);
  return json;
}

export interface CheckoutSession {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number | null;      // in the account currency's smallest unit (satang for THB)
  currency: string;
  payment_intent: string | null;
  presentment_details?: { presentment_amount: number; presentment_currency: string } | null;
  metadata: Record<string, string>;
}

export async function createCheckoutSession(secretKey: string, input: {
  bookingId: string;
  reference: string;
  totalThb: number;
  title: string;
  description: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
}) {
  return stripeRequest<CheckoutSession>(secretKey, "POST", "/checkout/sessions", {
    mode: "payment",
    customer_email: input.customerEmail,
    client_reference_id: input.reference,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    expires_at: Math.floor(input.expiresAt.getTime() / 1000),
    locale: "auto",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "thb",
          unit_amount: Math.round(input.totalThb * 100),
          product_data: { name: input.title, description: input.description.slice(0, 500) },
        },
      },
    ],
    metadata: { booking_id: input.bookingId, booking_reference: input.reference },
    payment_intent_data: {
      description: `${input.reference} · ${input.title}`.slice(0, 1000),
      metadata: { booking_id: input.bookingId, booking_reference: input.reference },
    },
  }, `checkout-${input.bookingId}-${Math.floor(Date.now() / 60000)}`);
}

export async function retrieveCheckoutSession(secretKey: string, sessionId: string) {
  return stripeRequest<CheckoutSession>(secretKey, "GET", `/checkout/sessions/${encodeURIComponent(sessionId)}`);
}

/** Validates a key by listing one checkout session (needs Checkout Sessions read). */
export async function verifyStripeKey(secretKey: string) {
  if (!/^(rk|sk)_(test|live)_[A-Za-z0-9]+$/.test(secretKey)) {
    throw new StripeError("That doesn't look like a Stripe key. It should start with rk_live_ or rk_test_.", 400);
  }
  await stripeRequest(secretKey, "GET", "/checkout/sessions", { limit: 1 });
  return { mode: secretKey.includes("_live_") ? ("live" as const) : ("test" as const), restricted: secretKey.startsWith("rk_") };
}

/** Stripe webhook signature check (HMAC-SHA256, tolerance 5 min). */
export async function verifyWebhookSignature(payload: string, header: string | null, secret: string) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = parts.t;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const { createHmac, timingSafeEqual } = await import("node:crypto");
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
