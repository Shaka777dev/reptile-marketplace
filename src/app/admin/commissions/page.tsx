import Link from "next/link";
import { recordCommissionPaymentAction } from "@/app/actions/admin";
import { PageHeader, Stat } from "@/components/admin/stat";
import { ActionForm } from "@/components/ui/action-form";
import { formatDate, formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Commission } from "@/lib/types";

type Summary = { breeder_id: string; display_name: string; commission_rate: number; sales_count: number; sales_total: number; commission_earned: number; commission_collected: number; commission_outstanding: number };
type CRow = Commission & { order: { reference: string; id: string } | null };
type PRow = { id: string; breeder_id: string; amount_thb: number; paid_on: string; method: string | null; reference: string | null; notes: string | null; breeder: { display_name: string } | null };

export default async function CommissionsPage() {
  const supabase = await createClient();
  const [{ data: summary }, { data: outstanding }, { data: payments }] = await Promise.all([
    supabase.rpc("breeder_sales_summary"),
    supabase.from("commissions").select("*, order:order_id(id, reference)").eq("status", "outstanding").order("created_at"),
    supabase.from("commission_payments").select("*, breeder:breeder_id(display_name)").order("paid_on", { ascending: false }).limit(100),
  ]);
  const rows = (summary ?? []) as Summary[];
  const totals = rows.reduce(
    (t, r) => ({
      sales: t.sales + Number(r.sales_total), earned: t.earned + Number(r.commission_earned),
      collected: t.collected + Number(r.commission_collected), outstanding: t.outstanding + Number(r.commission_outstanding),
    }),
    { sales: 0, earned: 0, collected: 0, outstanding: 0 },
  );
  const outByBreeder = new Map<string, CRow[]>();
  for (const c of (outstanding ?? []) as unknown as CRow[]) {
    outByBreeder.set(c.breeder_id, [...(outByBreeder.get(c.breeder_id) ?? []), c]);
  }

  return (
    <div className="space-y-10">
      <PageHeader title="Commissions" description="Breeders are paid directly by customers and owe the marketplace its commission.">
        <a href="/admin/reports/sales" className="btn btn-secondary btn-sm">Export sales CSV</a>
        <a href="/admin/reports/sales?type=commission_payments" className="btn btn-secondary btn-sm">Export commission payments</a>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total animal sales" value={formatTHB(totals.sales)} />
        <Stat label="Commission earned" value={formatTHB(totals.earned)} />
        <Stat label="Commission collected" value={formatTHB(totals.collected)} tone="green" />
        <Stat label="Outstanding" value={formatTHB(totals.outstanding)} tone={totals.outstanding ? "amber" : undefined} />
      </div>

      <section>
        <h2 className="mb-4 text-xl">By breeder</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Breeder</th><th>Rate</th><th>Sales</th><th>Sales value</th><th>Earned</th><th>Collected</th><th>Outstanding</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.breeder_id}>
                  <td><Link href={`/admin/breeders/${r.breeder_id}`} className="hover:text-forest-300">{r.display_name}</Link></td>
                  <td>{Number(r.commission_rate)}%</td>
                  <td>{r.sales_count}</td>
                  <td>{formatTHB(r.sales_total)}</td>
                  <td>{formatTHB(r.commission_earned)}</td>
                  <td className="text-forest-300">{formatTHB(r.commission_collected)}</td>
                  <td className={Number(r.commission_outstanding) ? "text-amber-glow" : ""}>{formatTHB(r.commission_outstanding)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl">Record a commission payment</h2>
        {outByBreeder.size === 0 && <p className="card p-6 text-sm text-bone-500">No outstanding commission. 🎉</p>}
        <div className="space-y-6">
          {[...outByBreeder.entries()].map(([breederId, list]) => {
            const name = rows.find((r) => r.breeder_id === breederId)?.display_name ?? "Breeder";
            return (
              <div key={breederId} className="card p-6">
                <h3 className="mb-4 font-sans font-semibold">{name}</h3>
                <ActionForm action={recordCommissionPaymentAction.bind(null, breederId)} submitLabel="Mark selected as paid" className="space-y-4">
                  <ul className="divide-y divide-bone-100/6 text-sm">
                    {list.map((c) => (
                      <li key={c.id}>
                        <label className="flex cursor-pointer items-center gap-3 py-2">
                          <input type="checkbox" name="commission_id" value={c.id} defaultChecked className="checkbox" />
                          <span className="font-mono">{c.order?.reference}</span>
                          <span className="text-bone-500">{formatDate(c.created_at)}</span>
                          <span className="text-bone-500">sale {formatTHB(c.sale_amount_thb)} @ {Number(c.rate)}%</span>
                          <span className="ml-auto font-semibold">{formatTHB(c.commission_thb)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <input className="input" type="date" name="paid_on" defaultValue={new Date().toISOString().slice(0, 10)} aria-label="Paid on" />
                    <input className="input" name="method" placeholder="Method (e.g. PromptPay)" />
                    <input className="input" name="reference" placeholder="Transfer reference" />
                    <input className="input" name="notes" placeholder="Notes" />
                  </div>
                </ActionForm>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl">Commission payment history</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Date</th><th>Breeder</th><th>Amount</th><th>Method</th><th>Reference</th><th>Notes</th></tr></thead>
            <tbody>
              {((payments ?? []) as unknown as PRow[]).length === 0 && <tr><td colSpan={6} className="py-6 text-center text-bone-500">No payments recorded yet.</td></tr>}
              {((payments ?? []) as unknown as PRow[]).map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.paid_on)}</td>
                  <td>{p.breeder?.display_name}</td>
                  <td className="text-forest-300">{formatTHB(p.amount_thb)}</td>
                  <td>{p.method ?? "—"}</td>
                  <td className="font-mono text-xs">{p.reference ?? "—"}</td>
                  <td className="text-bone-500">{p.notes ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
