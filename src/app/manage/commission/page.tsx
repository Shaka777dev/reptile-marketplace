import { recordCommissionPaymentAction, reviewRefundAction } from "@/app/actions/manage";
import { PageHeader, Stat, Stats } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { formatDay, formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Commission } from "@/lib/types";

type Summary = { operator_id: string; name: string; commission_rate: number; bookings: number; sales_total: number; commission_earned: number; commission_collected: number; commission_outstanding: number };
type CRow = Commission & { booking: { id: string; reference: string; tour_date: string; tour_title: string; payment_method: string } | null };
type PRow = { id: string; operator_id: string; amount_thb: number; paid_on: string; period: string | null; method: string | null; reference: string | null; operator: { name: string } | null };

function monthOf(iso: string) {
  return new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 7);
}

export default async function CommissionPage() {
  const m = await requireManager();
  const { tr } = await getTranslator();
  const supabase = await createClient();
  const [{ data: summary }, { data: outstanding }, { data: payments }, { data: all }] = await Promise.all([
    supabase.rpc("operator_commission_summary"),
    supabase.from("commissions").select("*, booking:booking_id(id, reference, tour_date, tour_title, payment_method)").eq("status", "outstanding").order("earned_at"),
    supabase.from("commission_payments").select("*, operator:operator_id(name)").order("paid_on", { ascending: false }).limit(100),
    supabase.from("commissions").select("operator_id, earned_at").neq("status", "void"),
  ]);
  const rows = (summary ?? []) as Summary[];
  const totals = rows.reduce((t, r) => ({ sales: t.sales + Number(r.sales_total), earned: t.earned + Number(r.commission_earned), collected: t.collected + Number(r.commission_collected), owed: t.owed + Number(r.commission_outstanding) }), { sales: 0, earned: 0, collected: 0, owed: 0 });
  const waiting = (c: CRow) => !!c.refund_claimed_at && !c.refund_reviewed_at;
  const refunds = ((outstanding ?? []) as unknown as CRow[]).filter(waiting);
  const byOperator = new Map<string, CRow[]>();
  for (const c of (outstanding ?? []) as unknown as CRow[]) byOperator.set(c.operator_id, [...(byOperator.get(c.operator_id) ?? []), c]);
  const months = new Map<string, Set<string>>();
  for (const c of (all ?? []) as { operator_id: string; earned_at: string }[]) {
    const set = months.get(c.operator_id) ?? new Set<string>();
    set.add(monthOf(c.earned_at));
    months.set(c.operator_id, set);
  }

  return (
    <div className="space-y-10">
      <PageHeader title={m.isAdmin ? "Commission" : tr("Statements")} description={m.isAdmin ? "Operators are paid directly by customers and settle commission monthly." : tr("Commission is invoiced monthly on paid bookings.")} />
      <Stats>
        <Stat label={tr("Paid booking value")} value={formatTHB(totals.sales)} />
        <Stat label={tr("Commission earned")} value={formatTHB(totals.earned)} />
        <Stat label={tr("Commission paid")} value={formatTHB(totals.collected)} tone="green" />
        <Stat label={tr("Outstanding")} value={formatTHB(totals.owed)} tone={totals.owed ? "amber" : undefined} />
      </Stats>

      {m.isAdmin && refunds.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl">Refunds to check</h2>
          <p className="mb-4 max-w-[70ch] text-sm text-ink-700">These operators say they refunded the customer. Check the reference with them, then decide. You can&apos;t create that month&apos;s invoices until these are done.</p>
          <ul className="space-y-4">
            {refunds.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-start justify-between gap-x-8 gap-y-4 p-5">
                <div className="min-w-0 text-sm">
                  <p className="text-base font-semibold text-ink-950">{rows.find((r) => r.operator_id === c.operator_id)?.name}, {c.booking && <Link className="link" href={`/manage/bookings/${c.booking.id}`}>{c.booking.reference}</Link>}</p>
                  <p className="mt-1 text-ink-700">{c.booking?.tour_title}, {c.booking ? formatDay(c.booking.tour_date) : ""}, paid by {c.booking?.payment_method === "card" ? "card" : "PromptPay"}</p>
                  <p className="mt-1">Their reference: <strong className="break-words">{c.refund_note}</strong></p>
                  <p className="mt-1">Booking {formatTHB(c.sale_amount_thb)}, our fee <strong>{formatTHB(c.commission_thb)}</strong>{c.invoice_id ? ". Already on an invoice: cancel and recreate that invoice to take the fee off." : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionForm action={reviewRefundAction.bind(null, c.id, true)} submitLabel="Approve, remove fee" submitClassName="btn btn-primary btn-sm" pendingText="…" confirm={`Remove our ${formatTHB(c.commission_thb)} fee?`} className="space-y-2" />
                  <ActionForm action={reviewRefundAction.bind(null, c.id, false)} submitLabel="Reject, keep fee" submitClassName="btn btn-secondary btn-sm" pendingText="…" className="space-y-2" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-xl">{m.isAdmin ? "By operator" : tr("Summary")}</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>{tr("Operator")}</th><th>{tr("Rate")}</th><th>{tr("Bookings")}</th><th>{tr("Value")}</th><th>{tr("Earned")}</th><th>{tr("Paid")}</th><th>{tr("Outstanding")}</th><th>{tr("Monthly statements (CSV)")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.operator_id}>
                  <td>{r.name}</td><td>{Number(r.commission_rate)}%</td><td>{r.bookings}</td><td>{formatTHB(r.sales_total)}</td>
                  <td>{formatTHB(r.commission_earned)}</td><td className="text-paid">{formatTHB(r.commission_collected)}</td>
                  <td className={Number(r.commission_outstanding) ? "text-amber-800" : ""}>{formatTHB(r.commission_outstanding)}</td>
                  <td className="space-x-2 text-sm">
                    {[...(months.get(r.operator_id) ?? [])].sort().reverse().slice(0, 6).map((mo) => (
                      <a key={mo} href={`/manage/reports/commission?operator=${r.operator_id}&month=${mo}`} className="text-orchid hover:underline">{mo}</a>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl">{m.isAdmin ? "Record a payment from an operator" : tr("Unpaid commission")}</h2>
        {byOperator.size === 0 && <p className="card p-6 text-sm text-ink-500">{tr("Nothing outstanding.")}</p>}
        <div className="space-y-6">
          {[...byOperator.entries()].map(([opId, list]) => {
            const name = rows.find((r) => r.operator_id === opId)?.name ?? "Operator";
            const inner = (
              <ul className="divide-y divide-ink-100 text-sm">
                {list.map((c) => (
                  <li key={c.id}>
                    <label className="flex flex-wrap items-center gap-3 py-2">
                      {m.isAdmin && <input type="checkbox" name="commission_id" value={c.id} defaultChecked={!waiting(c)} className="checkbox" />}
                      <span className="nums">{c.booking?.reference}</span>
                      <span className="text-ink-500">{c.booking ? formatDay(c.booking.tour_date) : ""}, {c.booking?.tour_title}</span>
                      <span className="text-ink-500">{formatTHB(c.sale_amount_thb)} @ {Number(c.rate)}%</span>
                      {waiting(c) && <Badge tone="amber">{tr("Refund being checked")}</Badge>}
                      <span className="ml-auto font-semibold">{formatTHB(c.commission_thb)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            );
            return (
              <div key={opId} className="card p-6">
                {m.isAdmin && <h3 className="mb-3 font-sans font-semibold">{name}</h3>}
                {m.isAdmin ? (
                  <ActionForm action={recordCommissionPaymentAction.bind(null, opId)} submitLabel="Mark selected as paid" className="space-y-4">
                    {inner}
                    <div className="grid gap-3 sm:grid-cols-5">
                      <input className="input" type="date" name="paid_on" defaultValue={new Date().toISOString().slice(0, 10)} aria-label="Paid on" />
                      <input className="input" name="period" placeholder="Period e.g. 2026-12" />
                      <input className="input" name="method" placeholder="Method" />
                      <input className="input" name="reference" placeholder="Invoice / transfer ref" />
                      <input className="input" name="notes" placeholder="Notes" />
                    </div>
                  </ActionForm>
                ) : inner}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl">{tr("Payment history")}</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>{tr("Date")}</th>{m.isAdmin && <th>Operator</th>}<th>{tr("Period")}</th><th>{tr("Amount")}</th><th>{tr("Method")}</th><th>{tr("Reference")}</th></tr></thead>
            <tbody>
              {((payments ?? []) as unknown as PRow[]).length === 0 && <tr><td colSpan={6} className="py-6 text-center text-ink-500">{tr("No payments yet.")}</td></tr>}
              {((payments ?? []) as unknown as PRow[]).map((p) => (
                <tr key={p.id}><td>{formatDay(p.paid_on)}</td>{m.isAdmin && <td>{p.operator?.name}</td>}<td>{p.period ?? "—"}</td><td className="text-paid">{formatTHB(p.amount_thb)}</td><td>{p.method ?? "—"}</td><td className="nums text-sm">{p.reference ?? "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
