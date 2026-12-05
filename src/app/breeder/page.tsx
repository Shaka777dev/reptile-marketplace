import { acknowledgePaymentAction } from "@/app/actions/breeder";
import { PageHeader, Stat } from "@/components/admin/stat";
import { AnimalStatusBadge, Badge, OrderStatusBadge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { animalTitle, formatDateTime, formatTHB } from "@/lib/format";
import { requireBreeder } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Animal, Order } from "@/lib/types";

type Summary = { sales_count: number; sales_total: number; commission_earned: number; commission_collected: number; commission_outstanding: number; commission_rate: number };
type ORow = Order & { items: { description: string }[]; payments: { status: string; breeder_acknowledged_at: string | null }[] };

/** Deliberately simple first version of the breeder area. The database and
 *  RLS already support breeders managing their own listings; the UI for that
 *  can be added without schema changes. */
export default async function BreederDashboard() {
  const { profile } = await requireBreeder();
  const supabase = await createClient();
  const [{ data: breeder }, { data: animals }, { data: orders }, { data: summary }] = await Promise.all([
    supabase.from("breeders").select("display_name").eq("id", profile.breeder_id).single(),
    supabase.from("animals").select("*, species:species_id(common_name)").eq("breeder_id", profile.breeder_id).order("created_at", { ascending: false }),
    supabase.from("orders").select("*, items:order_items(description), payments(status, breeder_acknowledged_at)").order("created_at", { ascending: false }).limit(100),
    supabase.rpc("breeder_sales_summary"),
  ]);
  const s = ((summary ?? []) as Summary[])[0];
  const orderRows = (orders ?? []) as unknown as ORow[];

  return (
    <div className="space-y-10">
      <PageHeader title={`Welcome, ${breeder?.display_name ?? "breeder"}`} description="Your listings, orders and commission." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sales" value={s?.sales_count ?? 0} hint={formatTHB(s?.sales_total ?? 0)} />
        <Stat label={`Commission (${Number(s?.commission_rate ?? 10)}%)`} value={formatTHB(s?.commission_earned ?? 0)} />
        <Stat label="Commission paid" value={formatTHB(s?.commission_collected ?? 0)} tone="green" />
        <Stat label="Commission owed" value={formatTHB(s?.commission_outstanding ?? 0)} tone={s?.commission_outstanding ? "amber" : undefined} />
      </div>

      <section>
        <h2 className="mb-4 text-xl">Orders</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Reference</th><th>Animal</th><th>Customer</th><th>Total</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {orderRows.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-bone-500">No orders yet.</td></tr>}
              {orderRows.map((o) => {
                const acknowledged = o.payments.some((p) => p.breeder_acknowledged_at);
                const open = ["awaiting_payment", "payment_reported"].includes(o.status);
                return (
                  <tr key={o.id}>
                    <td className="font-mono">{o.reference}<div className="font-sans text-xs text-bone-500">{formatDateTime(o.created_at)}</div></td>
                    <td className="text-bone-300">{o.items[0]?.description}</td>
                    <td>{o.customer_name}<div className="text-xs"><a className="text-forest-300" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></div></td>
                    <td>{formatTHB(o.total_thb)}</td>
                    <td><OrderStatusBadge status={o.status} /></td>
                    <td>
                      {open && !acknowledged && (
                        <form action={acknowledgePaymentAction.bind(null, o.id)}>
                          <SubmitButton className="btn btn-primary btn-sm" pendingText="…" confirm="Confirm the full amount is in your account?">I&apos;ve received payment</SubmitButton>
                        </form>
                      )}
                      {open && acknowledged && <Badge tone="green">You confirmed receipt — admin verifying</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl">Your listings</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Animal</th><th>Price</th><th>Status</th></tr></thead>
            <tbody>
              {((animals ?? []) as (Animal & { species: { common_name: string } })[]).map((a) => (
                <tr key={a.id}>
                  <td>{animalTitle(a)}<div className="text-xs text-bone-500">{a.species.common_name} · {a.reference_code}</div></td>
                  <td>{formatTHB(a.price_thb)}</td>
                  <td><AnimalStatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-bone-500">To add or change a listing, message the marketplace team. Self-service listing management is coming soon.</p>
      </section>
    </div>
  );
}
