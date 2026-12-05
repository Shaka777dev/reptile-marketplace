import Link from "next/link";
import { PageHeader } from "@/components/admin/stat";
import { OrderStatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatTHB, orderStatusLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Order, OrderStatus } from "@/lib/types";

type SP = Promise<{ status?: string; breeder?: string; q?: string }>;
type Row = Order & { breeder: { display_name: string } | null; items: { description: string }[] };

export default async function AdminOrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const supabase = await createClient();
  await supabase.rpc("release_expired_holds");
  let q = supabase.from("orders")
    .select("id, reference, customer_name, customer_phone, status, total_thb, created_at, breeder:breeder_id(display_name), items:order_items(description)")
    .order("created_at", { ascending: false }).limit(300);
  if (sp.status && sp.status in orderStatusLabel) q = q.eq("status", sp.status);
  if (sp.status === "open") q = q.in("status", ["new_enquiry", "awaiting_payment", "payment_reported"]);
  if (sp.breeder) q = q.eq("breeder_id", sp.breeder);
  if (sp.q) {
    const t = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`reference.ilike.%${t}%,customer_name.ilike.%${t}%,customer_phone.ilike.%${t}%,customer_email.ilike.%${t}%`);
  }
  const [{ data }, { data: breeders }] = await Promise.all([q, supabase.from("breeders").select("id, display_name").order("display_name")]);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div>
      <PageHeader title="Orders" description={`${rows.length} order${rows.length === 1 ? "" : "s"}`} />
      <form className="mb-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Reference, name, phone, email" className="input w-64" />
        <select name="status" defaultValue={sp.status ?? ""} className="input w-52">
          <option value="">All statuses</option>
          <option value="open">Open (needs action)</option>
          {(Object.keys(orderStatusLabel) as OrderStatus[]).map((s) => <option key={s} value={s}>{orderStatusLabel[s]}</option>)}
        </select>
        <select name="breeder" defaultValue={sp.breeder ?? ""} className="input w-48">
          <option value="">All breeders</option>
          {(breeders ?? []).map((b) => <option key={b.id} value={b.id}>{b.display_name}</option>)}
        </select>
        <button className="btn btn-secondary">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Reference</th><th>Animal</th><th>Customer</th><th>Breeder</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-bone-500">No orders found.</td></tr>}
            {rows.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`} className="font-mono text-forest-300 hover:underline">{o.reference}</Link></td>
                <td className="max-w-56 text-bone-300">{o.items[0]?.description}</td>
                <td>{o.customer_name}<div className="text-xs text-bone-500">{o.customer_phone}</div></td>
                <td className="text-bone-300">{o.breeder?.display_name}</td>
                <td>{formatTHB(o.total_thb)}</td>
                <td><OrderStatusBadge status={o.status} /></td>
                <td className="whitespace-nowrap text-bone-500">{formatDateTime(o.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
