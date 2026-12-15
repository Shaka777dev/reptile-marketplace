import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { retryCardPaymentAction } from "@/app/actions/public";
import { OperatorLogo } from "@/components/site/operator-logo";
import { PaymentReportForm } from "@/components/site/payment-report-form";
import { BookingStatusBadge } from "@/components/ui/badge";
import { IconWhatsApp } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { siteConfig, whatsappLink } from "@/config/site";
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
  const token = sp.t ?? "";
  let b = await load(reference, token);

  if (!b) {
    return (
      <div className="container-page max-w-lg py-24 text-center">
        <h1 className="mb-3 text-3xl">Booking not found</h1>
        <p className="text-ink-500">Please open the link from your booking email, or contact the tour operator with your booking reference.</p>
      </div>
    );
  }

  // Card payments: always ask Stripe directly whether this booking is paid.
  if (b.payment_method === "card" && ["pending_payment", "expired"].includes(b.status) && b.stripe_session_id) {
    const status = await reconcileCardBooking({ id: b.id, operator_id: b.operator.id, stripe_session_id: b.stripe_session_id, status: b.status, payment_method: b.payment_method });
    if (status !== b.status) b = (await load(reference, token)) ?? b;
  }

  const op = b.operator;
  const wa = whatsappLink(`Hi ${op.name}, about my booking ${b.reference}.`, op.whatsapp ?? "");
  const confirmed = b.status === "confirmed" || b.status === "completed";

  let qrSvg: string | null = null;
  if (b.promptpay && b.status === "pending_payment") {
    try {
      qrSvg = await QRCode.toString(buildPromptPayPayload(b.promptpay.id_type, b.promptpay.id, Number(b.total_thb)), { type: "svg", margin: 1 });
    } catch { qrSvg = null; }
  }

  return (
    <div style={{ ["--brand" as string]: op.brand_color }} className="min-h-dvh">
      {confirmed && <TrackEvent event="Purchase" once={b.reference} params={{ value: Number(b.total_thb), currency: "THB", content_name: b.tour_title, content_ids: [b.reference] }} />}
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 items-center gap-3">
          <Link href={`/${op.slug}`} className="flex items-center gap-3"><OperatorLogo operator={op} size={34} /><span className="font-display text-xl">{op.name}</span></Link>
        </div>
      </header>

      <main className="container-page max-w-3xl space-y-6 py-10">
        {confirmed && (
          <div className="reveal rounded-2xl bg-emerald-50 p-6 text-emerald-900 ring-1 ring-emerald-200">
            <p className="text-2xl font-display">You&apos;re booked! 🎉</p>
            <p className="mt-1 text-sm">A confirmation has been sent to {b.customer_email}. Save this page — it&apos;s your booking reference.</p>
          </div>
        )}
        {b.status === "pending_payment" && b.payment_method === "card" && (
          <div className="rounded-2xl bg-amber-50 p-6 text-amber-900 ring-1 ring-amber-200">
            <p className="font-semibold">{sp.paid ? "Checking your payment…" : sp.checkout_error ? "We couldn't open the payment page." : "Your spots are held — payment not completed yet."}</p>
            <p className="mt-1 text-sm">
              {sp.paid ? "This usually takes a few seconds. Refresh the page if it doesn't update." : `Complete payment${b.hold_expires_at ? ` before ${formatDateTime(b.hold_expires_at)} (Thailand time)` : ""} to confirm your booking.`}
            </p>
            <form action={retryCardPaymentAction} className="mt-4">
              <input type="hidden" name="reference" value={b.reference} />
              <input type="hidden" name="token" value={token} />
              <SubmitButton className="btn btn-primary" pendingText="Opening…">{`Pay ${formatTHB(b.total_thb)} now`}</SubmitButton>
            </form>
          </div>
        )}
        {b.status === "expired" && <div className="rounded-2xl bg-ink-100 p-6 text-sm text-ink-700">The payment window for this booking has closed and the spots were released. <Link href={`/${op.slug}${b.tour ? `/${b.tour.slug}` : ""}`} className="text-brand underline">Book again</Link>.</div>}
        {(b.status === "cancelled" || b.status === "refunded") && <div className="rounded-2xl bg-ink-100 p-6 text-sm text-ink-700">This booking was {b.status}. Contact {op.name} if you have questions.</div>}

        <section className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-ink-500">Booking reference</p>
              <p className="font-mono text-2xl font-semibold tracking-wide">{b.reference}</p>
            </div>
            <BookingStatusBadge status={b.status} />
          </div>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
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
          {b.tour?.what_to_bring && <p className="mt-4 border-t border-ink-100 pt-4 text-sm text-ink-700"><strong>Bring: </strong>{lines(b.tour.what_to_bring).join(", ")}</p>}
        </section>

        {b.promptpay && (b.status === "pending_payment" || b.status === "payment_reported") && (
          <section className="card space-y-5 p-6">
            <h2 className="text-xl">Pay by PromptPay</h2>
            {b.status === "pending_payment" ? (
              <>
                {qrSvg && (
                  <div className="mx-auto w-full max-w-[260px] rounded-2xl border border-ink-100 bg-white p-4">
                    <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                    <p className="mt-2 text-center text-sm font-semibold">{formatTHB(b.total_thb)}</p>
                  </div>
                )}
                <dl className="space-y-1 text-sm">
                  {b.promptpay.account_name && <div className="flex justify-between"><dt className="text-ink-500">Account name</dt><dd>{b.promptpay.account_name}</dd></div>}
                  <div className="flex justify-between"><dt className="text-ink-500">PromptPay</dt><dd className="font-mono">{maskPromptPayId(b.promptpay.id_type, b.promptpay.id)}</dd></div>
                  {b.hold_expires_at && <div className="flex justify-between"><dt className="text-ink-500">Pay before</dt><dd>{formatDateTime(b.hold_expires_at)}</dd></div>}
                </dl>
                <div className="border-t border-ink-100 pt-5"><PaymentReportForm reference={b.reference} token={token} /></div>
              </>
            ) : (
              <p className="rounded-xl bg-sky-50 p-4 text-sm text-sky-800">Payment reported — {op.name} will confirm once they see it in their account.</p>
            )}
          </section>
        )}

        <section className="card space-y-2 p-6 text-sm text-ink-700">
          <h2 className="mb-2 font-sans text-base font-semibold text-ink-950">Questions or changes?</h2>
          <p>Contact {op.name} directly{op.contact_phone ? ` on ${op.contact_phone}` : ""}{op.public_email ? ` or ${op.public_email}` : ""}.</p>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm mt-2"><IconWhatsApp className="size-4 text-emerald-600" /> WhatsApp {op.name}</a>}
          {op.cancellation_policy && <p className="whitespace-pre-line pt-3 text-xs text-ink-500"><strong>Cancellation policy:</strong> {op.cancellation_policy}</p>}
        </section>

        <p className="text-center text-xs text-ink-500">Booking system by {siteConfig.name}</p>
      </main>
    </div>
  );
}
