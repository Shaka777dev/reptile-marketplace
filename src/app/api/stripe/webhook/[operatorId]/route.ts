import { NextResponse, type NextRequest } from "next/server";
import { getOperatorWebhookSecret, reconcileCardBooking } from "@/lib/payments";
import { verifyWebhookSignature } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/admin";

/**
 * Optional per-operator Stripe webhook:
 *   https://YOUR-SITE/api/stripe/webhook/{operatorId}
 * Events: checkout.session.completed, checkout.session.async_payment_succeeded
 * Bookings are confirmed anyway when the customer returns or the booking page
 * is opened; the webhook just makes it instant even if they close the tab.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ operatorId: string }> }) {
  const { operatorId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(operatorId)) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 512 * 1024) {
    return new NextResponse("Payload too large", { status: 413 });
  }
  const payload = await request.text();
  if (payload.length > 512 * 1024) return new NextResponse("Payload too large", { status: 413 });
  const secret = await getOperatorWebhookSecret(operatorId).catch(() => null);
  if (!secret || !(await verifyWebhookSignature(payload, request.headers.get("stripe-signature"), secret))) {
    return new NextResponse("Invalid signature", { status: 400 });
  }
  // Signature verified above, so the payload really came from this operator's Stripe account.
  let event: { type: string; data: { object: { id: string; metadata?: Record<string, string> } } };
  try { event = JSON.parse(payload); } catch { return new NextResponse("Bad payload", { status: 400 }); }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const bookingId = event.data.object.metadata?.booking_id;
    if (bookingId) {
      const service = createServiceClient();
      const { data: booking } = await service
        .from("bookings")
        .select("id, operator_id, stripe_session_id, status, payment_method")
        .eq("id", bookingId)
        .eq("operator_id", operatorId)
        .maybeSingle();
      if (booking) await reconcileCardBooking(booking);
    }
  }
  return NextResponse.json({ received: true });
}
