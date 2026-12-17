import Link from "next/link";
import { notFound } from "next/navigation";
import { markInvoicePaidAction, reportInvoicePaymentAction, voidInvoiceAction } from "@/app/actions/manage";
import { Notice } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { InvoiceStatusBadge } from "@/components/ui/badge";
import { PAUSE_AFTER_DAYS, planLabel } from "@/config/pricing";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { addDays, bangkokToday, formatDateTime, formatDay, formatPeriod, formatTHB } from "@/lib/format";
import { platformPaymentQr } from "@/lib/platform-billing";
import { createClient } from "@/lib/supabase/server";
import type { PlatformInvoice } from "@/lib/types";

type Line = {
  id: string; sale_amount_thb: number; rate: number; commission_thb: number; earned_at: string;
  booking: { id: string; reference: string; tour_title: string; tour_date: string; source: "direct" | "ads"; source_detail: string | null } | null;
};

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  const supabase = await createClient();
  const [{ data: inv }, { data: lines }] = await Promise.all([
    supabase.from("platform_invoices").select("*, operator:operator_id(name, slug)").eq("id", id).maybeSingle(),
    supabase.from("commissions")
      .select("id, sale_amount_thb, rate, commission_thb, earned_at, booking:booking_id(id, reference, tour_title, tour_date, source, source_detail)")
      .eq("invoice_id", id).order("earned_at"),
  ]);
  if (!inv) notFound();
  const i = inv as PlatformInvoice & { operator: { name: string; slug: string } | null };
  const items = (lines ?? []) as unknown as Line[];
  const today = bangkokToday();
  const unpaid = i.status === "open" || i.status === "payment_reported";
  const overdue = i.status === "open" && i.due_on < today;
  const pausesOn = addDays(i.due_on, PAUSE_AFTER_DAYS + 1);
  const qr = unpaid ? await platformPaymentQr(Number(i.total_thb)) : null;
  const adsTotal = items.filter((l) => l.booking?.source === "ads").reduce((t, l) => t + Number(l.commission_thb), 0);

  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/manage/invoices" className="text-sm text-ink-500 hover:text-ink-950">{tr("← Invoices")}</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">{i.number}</h1>
          <p className="mt-1 text-ink-500">{i.operator?.name} · {formatPeriod(i.period)} · {tr("{plan} plan", { plan: planLabel[i.plan] })}</p>
        </div>
        <InvoiceStatusBadge status={i.status} overdue={overdue} lang={lang} />
      </div>

      {overdue && (
        <Notice tone="red">
          {tr("This invoice was due {date}.", { date: formatDay(i.due_on) })}{" "}
          {pausesOn <= today
            ? tr("Online booking is paused until it is paid.")
            : tr("If it is still unpaid on {date}, online booking pauses until it is paid.", { date: formatDay(pausesOn) })}
        </Notice>
      )}

      <section className="card overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="border-b border-ink-100 text-left text-xs uppercase tracking-wider text-ink-500">
            <tr><th className="p-4">{tr("Booking")}</th><th className="p-4">{tr("Came from")}</th><th className="p-4 text-right">{tr("Booking total")}</th><th className="p-4 text-right">{tr("Fee")}</th><th className="p-4 text-right">{tr("Amount")}</th></tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {items.map((l) => (
              <tr key={l.id}>
                <td className="p-4">
                  {l.booking ? <Link href={`/manage/bookings/${l.booking.id}`} className="font-medium text-sky-700 hover:underline">{l.booking.reference}</Link> : "—"}
                  <span className="block text-xs text-ink-500">{l.booking?.tour_title} · {formatDay(l.booking?.tour_date)}</span>
                </td>
                <td className="p-4">{l.booking?.source === "ads" ? <span className="text-violet-700">{tr("Our ads")}{l.booking.source_detail ? ` (${l.booking.source_detail})` : ""}</span> : tr("Direct")}</td>
                <td className="p-4 text-right">{formatTHB(l.sale_amount_thb)}</td>
                <td className="p-4 text-right">{Number(l.rate)}%</td>
                <td className="p-4 text-right">{formatTHB(l.commission_thb)}</td>
              </tr>
            ))}
            {Number(i.subscription_thb) > 0 && (
              <tr><td className="p-4" colSpan={4}>{tr("{plan} plan, monthly fee ({month})", { plan: planLabel[i.plan], month: formatPeriod(i.period) })}</td><td className="p-4 text-right">{formatTHB(i.subscription_thb)}</td></tr>
            )}
          </tbody>
          <tfoot className="border-t-2 border-ink-300 font-semibold">
            <tr><td className="p-4" colSpan={4}>{tr("Total")}{adsTotal > 0 && <span className="block text-xs font-normal text-ink-500">{tr("Includes {amount} on bookings from our ads", { amount: formatTHB(adsTotal) })}</span>}</td><td className="p-4 text-right text-lg">{formatTHB(i.total_thb)}</td></tr>
          </tfoot>
        </table>
      </section>

      <section className="card space-y-1 p-6 text-sm">
        <p><span className="text-ink-500">{tr("Issued:")}</span> {formatDateTime(i.issued_at)}</p>
        <p><span className="text-ink-500">{tr("Due:")}</span> {formatDay(i.due_on)}</p>
        {i.reported_at && <p><span className="text-ink-500">{tr("Operator reported paying:")}</span> {formatDateTime(i.reported_at)}{i.operator_reference && ` · ${tr("ref")} ${i.operator_reference}`}</p>}
        {i.paid_at && <p><span className="text-ink-500">{tr("Paid:")}</span> {formatDateTime(i.paid_at)}{i.paid_method && ` · ${i.paid_method}`}{i.paid_reference && ` · ${i.paid_reference}`}</p>}
        {i.notes && <p><span className="text-ink-500">{tr("Note:")}</span> {i.notes}</p>}
      </section>

      {unpaid && !m.isAdmin && (
        <section className="card grid gap-6 p-6 sm:grid-cols-[220px_1fr]">
          <div>
            {qr ? (
              <>
                <div className="rounded-2xl border border-ink-100 bg-paper p-3 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
                <p className="mt-2 text-center text-xs text-ink-500">{qr.payee.name} · PromptPay {qr.payee.masked}</p>
              </>
            ) : (
              <p className="text-sm text-ink-500">{tr("Payment details will be sent to you by email.")}</p>
            )}
          </div>
          <div>
            <h2 className="mb-1 text-xl">{tr("Pay {amount}", { amount: formatTHB(i.total_thb) })}</h2>
            <p className="mb-4 text-sm text-ink-500">{tr("Scan the QR code with any Thai banking app (the amount is filled in), then tell us below.")}</p>
            {i.status === "payment_reported"
              ? <Notice>{tr("Thanks, we've been told it's paid. We'll mark it paid once we see the money.")}</Notice>
              : (
                <ActionForm action={reportInvoicePaymentAction.bind(null, i.id)} submitLabel={tr("I've paid")} pendingText={tr("Sending…")}>
                  <div><label className="label" htmlFor="reference">{tr("Transfer reference")} <span className="font-normal text-ink-500">{tr("(optional)")}</span></label><input className="input" id="reference" name="reference" maxLength={120} /></div>
                </ActionForm>
              )}
          </div>
        </section>
      )}

      {unpaid && m.isAdmin && (
        <div className="grid gap-6 sm:grid-cols-2">
          <section className="card p-6">
            <h2 className="mb-4 text-xl">Mark as paid</h2>
            <ActionForm action={markInvoicePaidAction.bind(null, i.id)} submitLabel="Mark paid" pendingText="Saving…" confirm={`Confirm ${formatTHB(i.total_thb)} has arrived in your account?`}>
              <div><label className="label" htmlFor="method">Method</label><input className="input" id="method" name="method" defaultValue="PromptPay" maxLength={60} /></div>
              <div><label className="label" htmlFor="ref">Reference</label><input className="input" id="ref" name="reference" defaultValue={i.operator_reference ?? ""} maxLength={120} /></div>
              <div><label className="label" htmlFor="paid_on">Date received</label><input className="input" id="paid_on" name="paid_on" type="date" defaultValue={today} /></div>
            </ActionForm>
          </section>
          <section className="card p-6">
            <h2 className="mb-1 text-xl">Cancel invoice</h2>
            <p className="mb-4 text-sm text-ink-500">For mistakes. Its bookings go back into the pool and are included the next time you create invoices for this month.</p>
            <ActionForm action={voidInvoiceAction.bind(null, i.id)} submitLabel="Cancel invoice" submitClassName="btn btn-danger" confirm="Cancel this invoice?">
              <div><label className="label" htmlFor="note">Reason</label><input className="input" id="note" name="note" maxLength={500} /></div>
            </ActionForm>
          </section>
        </div>
      )}
    </div>
  );
}
