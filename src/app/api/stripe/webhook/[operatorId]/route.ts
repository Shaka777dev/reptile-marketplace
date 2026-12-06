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
  const payload = await request.text();
  const secret = await getOperatorWebhookSecret(operatorId).catch(() => null);
  if (!secret || !(await verifyWebhookSignature(payload, request.headers.get("stripe-signature"), secret))) {
    return new NextResponse("Invalid signature", { status: 400 });
  }
  const event = JSON.parse(payload) as { type: string; data: { object: { id: string; metadata?: Record<string, string> } } };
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
