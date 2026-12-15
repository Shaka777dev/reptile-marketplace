import Link from "next/link";
import { notFound } from "next/navigation";
import { checkCardPaymentAction, confirmManualPaymentAction, saveBookingNotesAction, setBookingStatusAction } from "@/app/actions/manage";
import { PrivateLink } from "@/components/manage/private-link";
import { PageHeader } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, BookingStatusBadge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireManager } from "@/lib/auth";
import { bookingStatusLabel, commissionStatusLabel, formatDateTime, formatDay, formatMoney, formatTHB, guestsLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Booking, BookingStatus, Commission, Payment } from "@/lib/types";
import { getTranslator } from "@/lib/lang";

type History = { id: string; to_status: BookingStatus; note: string | null; created_at: string };

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: booking }, { data: payments }, { data: history }, { data: commission }] = await Promise.all([
    supabase.from("bookings").select("*, operator:operator_id(id, name, slug)").eq("id", id).maybeSingle(),
    supabase.from("payments").select("*").eq("booking_id", id).order("created_at", { ascending: false }),
    supabase.from("booking_status_history").select("*").eq("booking_id", id).order("created_at"),
    supabase.from("commissions").select("*").eq("booking_id", id).maybeSingle(),
  ]);
  if (!booking) notFound();
  const b = booking as Booking & { operator: { id: string; name: string; slug: string } };
  const pays = (payments ?? []) as Payment[];
  const c = commission as Commission | null;
  const awaiting = ["pending_payment", "payment_reported", "expired"].includes(b.status);
  const transitions: { value: BookingStatus; label: string }[] = ({
    pending_payment: [{ value: "cancelled", label: tr("Cancel booking (unpaid)") }],
    payment_reported: [{ value: "pending_payment", label: tr("Payment not received: reject report") }, { value: "cancelled", label: tr("Cancel booking") }],
    expired: [{ value: "cancelled", label: tr("Cancel booking") }],
    confirmed: [{ value: "completed", label: tr("Mark tour completed") }, { value: "refunded", label: tr("Mark refunded (after refunding the customer)") }],
    completed: [{ value: "refunded", label: tr("Mark refunded (after refunding the customer)") }],
    cancelled: [], refunded: [],
  } as Record<BookingStatus, { value: BookingStatus; label: string }[]>)[b.status];
  const phoneDigits = (b.customer_phone ?? "").replace(/\D/g, "");

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/manage/bookings" className="text-sm text-ink-500 hover:text-ink-950">{tr("← Bookings")}</Link>
        <PageHeader title={`${b.reference}`} description={`${b.tour_title}${m.isAdmin ? ` · ${b.operator.name}` : ""}`}><BookingStatusBadge status={b.status} lang={lang} /></PageHeader>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-2 p-6 text-sm">
          <h2 className="mb-2 text-lg">{tr("Trip")}</h2>
          <p><span className="text-ink-500">{tr("Date")}:</span> <strong>{formatDay(b.tour_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong></p>
          <p><span className="text-ink-500">{tr("Guests")}:</span> {guestsLabel(b.adults, b.children)}</p>
          <p><span className="text-ink-500">{tr("Prices")}:</span> {formatTHB(b.adult_price_thb)} {tr("adult")}{b.children ? `, ${formatTHB(b.child_price_thb)} ${tr("child")}` : ""}</p>
          <p><span className="text-ink-500">{tr("Total")}:</span> <strong>{formatTHB(b.total_thb)}</strong> · {b.payment_method === "card" ? tr("Card (Stripe)") : "PromptPay"}</p>
          <p><span className="text-ink-500">{tr("Came from")}:</span> {b.source === "ads"
            ? <span className="rounded-full bg-violet-50 px-2 py-0.5 text-violet-700">{tr("BeyondStride ads")}{b.source_detail ? ` · ${b.source_detail}` : ""}</span>
            : tr("Your own customers (direct)")}</p>
          <p><span className="text-ink-500">{tr("Platform fee")} ({Number(b.commission_rate)}%):</span> {formatTHB(c?.commission_thb ?? Math.round(b.total_thb * b.commission_rate) / 100)}{c && <> · {tr(commissionStatusLabel[c.status])}</>}</p>
          {b.hold_expires_at && awaiting && <p className="text-amber-700">{tr("Spots held until")} {formatDateTime(b.hold_expires_at)}</p>}
        </section>
        <section className="card space-y-2 p-6 text-sm">
          <h2 className="mb-2 text-lg">{tr("Lead guest")}</h2>
          <p className="text-base font-medium">{b.customer_name}</p>
          <p><a className="text-sky-700" href={`mailto:${b.customer_email}`}>{b.customer_email}</a></p>
          {b.customer_phone && <p><a className="text-sky-700" href={`tel:${b.customer_phone}`}>{b.customer_phone}</a>{phoneDigits && <> · <a className="text-sky-700" href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}</p>}
          {b.customer_country && <p><span className="text-ink-500">{tr("Country")}:</span> {b.customer_country}</p>}
          {b.pickup_location && <p><span className="text-ink-500">{tr("Pickup")}:</span> {b.pickup_location}</p>}
          {b.customer_notes && <p className="whitespace-pre-line rounded-xl bg-sand-100 p-3">{b.customer_notes}</p>}
        </section>
      </div>

      <section className="card p-6">
        <h2 className="mb-4 text-lg">{tr("Payment")}</h2>
        {pays.length === 0 ? <p className="text-sm text-ink-500">{tr("No payment recorded yet.")}</p> : (
          <ul className="divide-y divide-ink-100 text-sm">
            {pays.map((p) => (
              <li key={p.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={p.status === "confirmed" ? "green" : p.status === "rejected" ? "red" : "blue"}>{p.status}</Badge>
                  <span>{formatTHB(p.amount_thb)} · {p.provider === "stripe" ? "Stripe" : tr("Manual")}</span>
                  {p.presentment_currency && p.presentment_currency !== "THB" && <span className="text-ink-500">({tr("customer paid")} {formatMoney(p.presentment_amount, p.presentment_currency)})</span>}
                  <span className="text-ink-500">{formatDateTime(p.created_at)}</span>
                </div>
                {p.external_id && <p className="font-mono text-xs text-ink-500">{p.external_id}</p>}
                {p.customer_reference && <p>{tr("Transfer ref")}: <span className="font-mono">{p.customer_reference}</span></p>}
                {p.customer_note && <p className="text-ink-700">{p.customer_note}</p>}
                {p.evidence_path && <p>{tr("Slip")}:<PrivateLink kind="evidence" path={p.evidence_path} label={tr("View")} /> <span className="text-xs text-ink-500">({tr("supporting evidence only. Check your account")})</span></p>}
                {p.verification_note && <p className="text-xs text-ink-500">{p.verification_note}</p>}
              </li>
            ))}
          </ul>
        )}

        {b.payment_method === "card" && awaiting && b.stripe_session_id && (
          <form action={checkCardPaymentAction.bind(null, b.id)} className="mt-4">
            <SubmitButton className="btn btn-secondary btn-sm" pendingText={tr("Checking Stripe…")}>{tr("Check Stripe for payment")}</SubmitButton>
          </form>
        )}

        {awaiting && (
          <div className="mt-6 rounded-2xl bg-emerald-50/60 p-5 ring-1 ring-emerald-200">
            <h3 className="mb-1 font-sans font-semibold">{tr("Confirm payment received")}</h3>
            <p className="mb-4 text-sm text-ink-700">{tr("Only confirm after you've seen the money in your account. A screenshot alone isn't proof.")}</p>
            <ActionForm action={confirmManualPaymentAction.bind(null, b.id)} submitLabel={tr("Confirm payment")} pendingText={tr("Confirming…")}
              confirm={tr("Confirm {amount} is in your account? The customer will be emailed a confirmation.", { amount: formatTHB(b.total_thb) })} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label" htmlFor="received_amount">{tr("Amount received (THB)")}</label><input id="received_amount" name="received_amount" type="number" step="0.01" defaultValue={b.total_thb} className="input" required /></div>
                <div><label className="label" htmlFor="note">{tr("Note")}</label><input id="note" name="note" className="input" placeholder={tr("e.g. Seen in KBank 14:20")} /></div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="verified" className="checkbox" required /> {tr("The money is in my account.")}</label>
            </ActionForm>
          </div>
        )}
      </section>

      {transitions.length > 0 && (
        <section className="card p-6">
          <h2 className="mb-4 text-lg">{tr("Change booking")}</h2>
          <ActionForm action={setBookingStatusAction.bind(null, b.id)} submitLabel={tr("Update booking")} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div><label className="label" htmlFor="status">{tr("Action")}</label><select id="status" name="status" className="input">{transitions.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
            <div><label className="label" htmlFor="snote">{tr("Note")}</label><input id="snote" name="note" className="input" placeholder={tr("Reason (kept in history)")} /></div>
          </ActionForm>
          {b.payment_method === "card" && ["confirmed", "completed"].includes(b.status) && (
            <p className="hint mt-3">{tr("Card refunds are made in your Stripe dashboard (Payments → find {ref} → Refund). Then mark it refunded here so no fee is charged.", { ref: b.reference })}</p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg">{tr("History")}</h2>
          <ol className="space-y-3 border-l border-ink-100 pl-4 text-sm">
            {((history ?? []) as History[]).map((h) => (
              <li key={h.id}><p>{tr(bookingStatusLabel[h.to_status])}{h.note && <span className="text-ink-500"> — {h.note}</span>}</p><p className="text-xs text-ink-500">{formatDateTime(h.created_at)}</p></li>
            ))}
          </ol>
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg">{tr("Private notes")}</h2>
          <ActionForm action={saveBookingNotesAction.bind(null, b.id)} submitLabel={tr("Save notes")} submitClassName="btn btn-secondary btn-sm">
            <textarea name="operator_notes" className="input min-h-28" defaultValue={b.operator_notes ?? ""} placeholder={tr("Only visible to you and the admin")} />
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
