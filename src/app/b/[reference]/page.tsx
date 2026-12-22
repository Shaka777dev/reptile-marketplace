import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import QRCode from "qrcode";
import { retryCardPaymentAction } from "@/app/actions/public";
import { brandStyle } from "@/components/site/brand";
import { OperatorLogo } from "@/components/site/operator-logo";
import { PaymentReportForm } from "@/components/site/payment-report-form";
import { BookingStatusBadge } from "@/components/ui/badge";
import { IconChat, IconCheck } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { lineLink, siteConfig } from "@/config/site";
import { bookingCookieName } from "@/lib/booking-link";
import { formatDateTime, formatDay, formatMoney, formatTHB, guestsLabel, lines } from "@/lib/format";
import { reconcileCardBooking } from "@/lib/payments";
import { buildPromptPayPayload, maskPromptPayId } from "@/lib/promptpay";
import { createPublicClient } from "@/lib/supabase/public";
import { TrackEvent } from "@/components/site/analytics";
import type { CustomerBookingView } from "@/lib/types";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ reference: string }>; searchParams: Promise<{ t?: string; new?: string; paid?: string; cancelled?: string; checkout_error?: string }> };

async function load(reference: string, token: string) {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("get_booking_for_customer", { p_reference: reference, p_token: token });
  return data as CustomerBookingView | null;
}

export default async function BookingPage({ params, searchParams }: Props) {
  const { reference } = await params;
  const sp = await searchParams;
  const token = sp.t || (await cookies()).get(bookingCookieName(reference))?.value || "";
  let b = await load(reference, token);

  if (!b) {
    return (
      <div className="container-page py-24">
        <h1 className="mb-4 text-4xl">Booking not found</h1>
        <p className="max-w-[52ch] text-lg text-ink-700">Please open the link from your booking email, or contact the tour operator with your booking reference.</p>
      </div>
    );
  }

  // Card payments: always ask Stripe directly whether this booking is paid.
  if (b.payment_method === "card" && ["pending_payment", "expired"].includes(b.status) && b.stripe_session_id) {
    const status = await reconcileCardBooking({ id: b.id, operator_id: b.operator.id, stripe_session_id: b.stripe_session_id, status: b.status, payment_method: b.payment_method });
    if (status !== b.status) b = (await load(reference, token)) ?? b;
  }

  const op = b.operator;
  const line = lineLink(op.line_id);
  const confirmed = b.status === "confirmed" || b.status === "completed";

  let qrSvg: string | null = null;
  if (b.promptpay && b.status === "pending_payment") {
    try {
      qrSvg = await QRCode.toString(buildPromptPayPayload(b.promptpay.id_type, b.promptpay.id, Number(b.total_thb)), { type: "svg", margin: 1 });
    } catch { qrSvg = null; }
  }

  return (
    <div style={brandStyle(op.brand_color)} className="min-h-dvh">
      {confirmed && <TrackEvent event="Purchase" once={b.reference} params={{ value: Number(b.total_thb), currency: "THB", content_name: b.tour_title, content_ids: [b.reference] }} />}
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 md:h-[72px] items-center gap-3">
          <Link href={`/${op.slug}`} className="flex items-center gap-3"><OperatorLogo operator={op} size={34} /><span className="text-lg font-semibold tracking-[-0.015em] text-ink-950">{op.name}</span></Link>
        </div>
      </header>

      {confirmed && (
        <div className="bg-paid text-white">
          <div className="container-page max-w-3xl py-12 md:py-16">
            <h1 className="flex items-center gap-3 text-[2.25rem] text-white md:gap-4 md:text-6xl"><IconCheck className="size-8 shrink-0 md:size-12" />You&apos;re booked</h1>
            <p className="mt-4 max-w-[52ch] text-lg">We sent the confirmation to {b.customer_email}. Keep this page: it shows your booking reference.</p>
          </div>
        </div>
      )}

      <main className="container-page max-w-3xl space-y-8 pt-8 pb-16 md:pt-12">
        {b.status === "pending_payment" && b.payment_method === "card" && (
          <div className="note note-wait p-6">
            <p className="text-lg font-semibold">{sp.paid ? "Checking your payment…" : sp.checkout_error ? "We couldn't open the payment page." : "Your places are held. Payment is not completed yet."}</p>
            <p className="mt-1">
              {sp.paid ? "This usually takes a few seconds. Refresh the page if it doesn't update." : `Complete payment${b.hold_expires_at ? ` before ${formatDateTime(b.hold_expires_at)} (Thailand time)` : ""} to confirm your booking.`}
            </p>
            <form action={retryCardPaymentAction} className="mt-4">
              <input type="hidden" name="reference" value={b.reference} />
              <input type="hidden" name="token" value={token} />
              <SubmitButton className="btn btn-primary" pendingText="Opening…">{sp.paid ? "Check again" : `Pay ${formatTHB(b.total_thb)} now`}</SubmitButton>
            </form>
          </div>
        )}
        {b.status === "expired" && <div className="note p-6">The payment window for this booking has closed and the spots were released. <Link href={`/${op.slug}${b.tour ? `/${b.tour.slug}` : ""}`} className="link">Book again</Link>.</div>}
        {(b.status === "cancelled" || b.status === "refunded") && <div className="note p-6">This booking was {b.status}. Contact {op.name} if you have questions.</div>}

        <section className="card p-5 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-ink-500">Booking reference</p>
              <p className="nums text-3xl font-semibold tracking-[-0.01em] text-ink-950">{b.reference}</p>
            </div>
            <BookingStatusBadge status={b.status} />
          </div>
          <dl className="grid gap-x-10 gap-y-5 border-t border-ink-100 pt-6 text-ink-950 sm:grid-cols-2">
            <div><dt className="text-ink-500">Tour</dt><dd className="font-medium">{b.tour_title}</dd></div>
            <div><dt className="text-ink-500">Date</dt><dd className="font-medium">{formatDay(b.tour_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</dd></div>
            <div><dt className="text-ink-500">Guests</dt><dd>{guestsLabel(b.adults, b.children)}</dd></div>
            <div><dt className="text-ink-500">Lead guest</dt><dd>{b.customer_name}</dd></div>
            {b.tour?.duration_text && <div><dt className="text-ink-500">Time</dt><dd>{b.tour.duration_text}</dd></div>}
            {b.tour?.meeting_point && <div><dt className="text-ink-500">Meeting point</dt><dd>{b.tour.meeting_point}</dd></div>}
            {b.pickup_location && <div><dt className="text-ink-500">Your pickup</dt><dd>{b.pickup_location}</dd></div>}
            <div>
              <dt className="text-ink-500">{confirmed ? "Paid" : "Total"}</dt>
              <dd className="font-semibold">
                {formatTHB(b.total_thb)}
                {b.latest_payment?.presentment_currency && b.latest_payment.presentment_currency !== "THB" && (
                  <span className="ml-1 font-normal text-ink-500">({formatMoney(b.latest_payment.presentment_amount, b.latest_payment.presentment_currency)})</span>
                )}
              </dd>
            </div>
          </dl>
          {b.tour?.what_to_bring && <p className="mt-6 border-t border-ink-100 pt-5 text-ink-700"><strong>Bring: </strong>{lines(b.tour.what_to_bring).join(", ")}</p>}
        </section>

        {b.promptpay && (b.status === "pending_payment" || b.status === "payment_reported") && (
          <section className="card space-y-6 p-5 sm:p-8">
            <h2 className="display text-2xl">Pay by PromptPay</h2>
            {b.status === "pending_payment" ? (
              <>
                {qrSvg && (
                  <div className="mx-auto w-full max-w-[280px] rounded-md border border-ink-300 bg-white p-4">
                    <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                    <p className="nums mt-2 text-center text-lg font-semibold text-ink-950">{formatTHB(b.total_thb)}</p>
                  </div>
                )}
                <dl className="space-y-2">
                  {b.promptpay.account_name && <div className="flex justify-between"><dt className="text-ink-500">Account name</dt><dd>{b.promptpay.account_name}</dd></div>}
                  <div className="flex justify-between"><dt className="text-ink-500">PromptPay</dt><dd className="nums">{maskPromptPayId(b.promptpay.id_type, b.promptpay.id)}</dd></div>
                  {b.hold_expires_at && <div className="flex justify-between"><dt className="text-ink-500">Pay before</dt><dd>{formatDateTime(b.hold_expires_at)}</dd></div>}
                </dl>
                <div className="border-t border-ink-100 pt-5"><PaymentReportForm reference={b.reference} token={token} /></div>
              </>
            ) : (
              <p className="note">Payment reported. {op.name} will confirm once they see it in their account.</p>
            )}
          </section>
        )}

        <section className="space-y-2 border-t border-ink-100 pt-8 text-ink-700">
          <h2 className="mb-2 text-xl">Questions or changes?</h2>
          <p>Contact {op.name} directly{op.contact_phone ? ` on ${op.contact_phone}` : ""}{op.public_email ? ` or ${op.public_email}` : ""}.</p>
          {line && <a href={line} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm mt-2"><IconChat className="size-4" /> Message {op.name} on LINE</a>}
          {op.cancellation_policy && <p className="whitespace-pre-line pt-3 text-[15px] text-ink-500"><strong>Cancellation policy:</strong> {op.cancellation_policy}</p>}
        </section>

        <p className="text-[15px] text-ink-500">Booking system by {siteConfig.name}</p>
      </main>
    </div>
  );
}
