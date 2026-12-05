import Link from "next/link";
import { PageHeader, Stat } from "@/components/admin/stat";
import { OrderStatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

type Stats = Record<string, number>;

export default async function AdminDashboard() {
  const supabase = await createClient();
  await supabase.rpc("release_expired_holds"); // lazily release unpaid holds
  const [{ data: stats }, { data: recent }] = await Promise.all([
    supabase.rpc("admin_dashboard_stats"),
    supabase.from("orders").select("id, reference, customer_name, status, total_thb, created_at, breeder:breeder_id(display_name)")
      .order("created_at", { ascending: false }).limit(8),
  ]);
  const s = (stats ?? {}) as Stats;
  const orders = (recent ?? []) as unknown as (Order & { breeder: { display_name: string } | null })[];

  return (
    <div>
      <PageHeader title="Dashboard" description="Marketplace overview">
        <Link href="/admin/animals/new" className="btn btn-primary btn-sm">Add animal</Link>
      </PageHeader>

      {s.orders_payment_reported > 0 && (
        <Link href="/admin/orders?status=payment_reported" className="mb-6 block rounded-2xl border border-amber-glow/40 bg-amber-glow/10 p-4 text-sm text-amber-glow">
          {s.orders_payment_reported} order{s.orders_payment_reported > 1 ? "s have" : " has"} a payment reported and waiting for verification →
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Registered breeders" value={s.breeders_total ?? 0} hint={`${s.breeders_active ?? 0} active`} />
        <Stat label="Animal listings" value={s.animals_total ?? 0} hint={`${s.animals_pending ?? 0} pending approval`} />
        <Stat label="Available animals" value={s.animals_available ?? 0} tone="green" />
        <Stat label="Pending orders" value={s.orders_pending ?? 0} tone={s.orders_pending ? "amber" : undefined} />
        <Stat label="Completed sales" value={s.sales_completed ?? 0} />
        <Stat label="Total transaction value" value={formatTHB(s.sales_value)} />
        <Stat label="Commission earned" value={formatTHB(s.commission_earned)} hint={`${formatTHB(s.commission_collected)} collected`} tone="green" />
        <Stat label="Outstanding commission" value={formatTHB(s.commission_outstanding)} tone={s.commission_outstanding ? "amber" : undefined} />
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm text-forest-300 hover:underline">All orders →</Link>
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Reference</th><th>Customer</th><th>Breeder</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-bone-500">No orders yet.</td></tr>}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.id}`} className="font-mono text-forest-300 hover:underline">{o.reference}</Link></td>
                  <td>{o.customer_name}</td>
                  <td className="text-bone-300">{o.breeder?.display_name}</td>
                  <td>{formatTHB(o.total_thb)}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td className="text-bone-500">{formatDateTime(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
