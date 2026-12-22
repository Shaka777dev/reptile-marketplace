import "server-only";
import { decryptSecret } from "./crypto";
import { createCheckoutSession, retrieveCheckoutSession, StripeError } from "./stripe";
import { sendBookingConfirmation } from "./notify";
import { createServiceClient } from "./supabase/admin";

/**
 * Card payments run through each operator's OWN Stripe account using a
 * restricted key they paste into their settings. The platform never holds
 * customer money. Payment is verified by asking Stripe directly (on return
 * from checkout, when the booking page is opened, from the dashboards, and
 * from the optional webhook) — never by trusting the browser.
 */

export async function getOperatorStripeKey(operatorId: string) {
  const service = createServiceClient();
  const { data } = await service
    .from("operator_private")
    .select("stripe_key_encrypted")
    .eq("operator_id", operatorId)
    .single();
  if (!data?.stripe_key_encrypted) return null;
  return decryptSecret(data.stripe_key_encrypted);
}

export async function getOperatorWebhookSecret(operatorId: string) {
  const service = createServiceClient();
  const { data } = await service
    .from("operator_private")
    .select("stripe_webhook_secret_encrypted")
    .eq("operator_id", operatorId)
    .single();
  return data?.stripe_webhook_secret_encrypted ? decryptSecret(data.stripe_webhook_secret_encrypted) : null;
}

/** The customer's earlier payment page was already used: check that payment, never open a second one. */
export class AlreadyPaidError extends Error {}

/** Creates the Stripe Checkout page for a card booking, or returns the one that is still open. */
export async function startCardCheckout(input: {
  bookingId: string;
  reference: string;
  token: string;
  operatorId: string;
  operatorSlug: string;
  operatorName: string;
  tourTitle: string;
  tourDate: string;
  adults: number;
  children: number;
  totalThb: number;
  customerEmail: string;
  baseUrl: string;
  existingSessionId?: string | null;
}) {
  const key = await getOperatorStripeKey(input.operatorId);
  if (!key) throw new Error("Card payment is not set up for this operator.");

  // One booking, one payment. A new page is opened only when Stripe says the last one can no longer be paid.
  if (input.existingSessionId) {
    const existing = await retrieveCheckoutSession(key, input.existingSessionId); // if Stripe can't tell us, stop here
    if (existing.status === "complete" || existing.payment_status === "paid") throw new AlreadyPaidError();
    if (existing.status === "open") {
      if (existing.url) return existing.url;
      throw new Error("The open payment page has no address.");
    }
  }

  const guests = `${input.adults} adult${input.adults > 1 ? "s" : ""}${input.children ? `, ${input.children} child${input.children > 1 ? "ren" : ""}` : ""}`;
  const session = await createCheckoutSession(key, {
    bookingId: input.bookingId,
    reference: input.reference,
    totalThb: input.totalThb,
    title: `${input.tourTitle} — ${input.operatorName}`,
    description: `${input.tourDate} · ${guests} · Booking ${input.reference}`,
    customerEmail: input.customerEmail,
    successUrl: `${input.baseUrl}/b/${input.reference}?t=${input.token}&paid=1`,
    cancelUrl: `${input.baseUrl}/b/${input.reference}?t=${input.token}&cancelled=1`,
    expiresAt: new Date(Date.now() + 31 * 60 * 1000),
  });

  const service = createServiceClient();
  const { error } = await service.rpc("attach_checkout_session", { p_booking_id: input.bookingId, p_session_id: session.id });
  if (error) throw new Error(error.message);
  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

/**
 * Asks Stripe whether a booking's checkout session has been paid and, if so,
 * confirms the booking. Safe to call repeatedly.
 */
export async function reconcileCardBooking(booking: {
  id: string;
  operator_id: string;
  stripe_session_id: string | null;
  status: string;
  payment_method: string;
}) {
  if (booking.payment_method !== "card" || !booking.stripe_session_id) return booking.status;
  if (!["pending_payment", "expired"].includes(booking.status)) return booking.status;
  try {
    const key = await getOperatorStripeKey(booking.operator_id);
    if (!key) return booking.status;
    const session = await retrieveCheckoutSession(key, booking.stripe_session_id);
    if (session.payment_status !== "paid" || session.currency.toLowerCase() !== "thb") return booking.status;
    const service = createServiceClient();
    const { data, error } = await service.rpc("mark_stripe_paid", {
      p_booking_id: booking.id,
      p_session_id: session.id,
      p_payment_intent: session.payment_intent,
      p_amount_thb: (session.amount_total ?? 0) / 100,
      p_presentment_currency: session.presentment_details?.presentment_currency ?? null,
      p_presentment_amount: session.presentment_details ? session.presentment_details.presentment_amount / 100 : null,
    });
    if (error) {
      console.error("mark_stripe_paid failed", booking.id, error.message);
      return booking.status;
    }
    if (data === "newly_confirmed") {
      await sendBookingConfirmation(booking.id);
      return "confirmed";
    }
    return (data as string) ?? booking.status;
  } catch (err) {
    if (!(err instanceof StripeError)) console.error("reconcileCardBooking", booking.id, err instanceof Error ? err.message : "unknown");
    return booking.status;
  }
}

/** Reconciles recent unpaid card bookings (used by dashboards; bounded). */
export async function reconcilePendingCardBookings(operatorId?: string) {
  const service = createServiceClient();
  let q = service
    .from("bookings")
    .select("id, operator_id, stripe_session_id, status, payment_method")
    .eq("payment_method", "card")
    .in("status", ["pending_payment", "expired"])
    .not("stripe_session_id", "is", null)
    .gte("created_at", new Date(Date.now() - 48 * 3600 * 1000).toISOString())
    .limit(25);
  if (operatorId) q = q.eq("operator_id", operatorId);
  const { data } = await q;
  await Promise.all((data ?? []).map((b) => reconcileCardBooking(b)));
}
