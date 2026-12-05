import Link from "next/link";
import { notFound } from "next/navigation";
import { confirmPaymentAction, saveOrderNotesAction, setOrderStatusAction } from "@/app/actions/admin";
import { DocumentLink } from "@/components/admin/document-link";
import { PageHeader } from "@/components/admin/stat";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, OrderStatusBadge } from "@/components/ui/badge";
import { commissionStatusLabel, formatDateTime, formatTHB, orderStatusLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Commission, Order, OrderStatus, Payment } from "@/lib/types";

type History = { id: string; from_status: OrderStatus | null; to_status: OrderStatus; note: string | null; created_at: string };
type Item = { id: string; description: string; price_thb: number; animal: { id: string; reference_code: string } | null };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: order }, { data: items }, { data: payments }, { data: history }, { data: commission }] = await Promise.all([
    supabase.from("orders").select("*, breeder:breeder_id(id, display_name, contact_phone, whatsapp)").eq("id", id).maybeSingle(),
    supabase.from("order_items").select("id, description, price_thb, animal:animal_id(id, reference_code)").eq("order_id", id),
    supabase.from("payments").select("*").eq("order_id", id).order("reported_at", { ascending: false }),
    supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at"),
    supabase.from("commissions").select("*").eq("order_id", id).maybeSingle(),
  ]);
  if (!order) notFound();
  const o = order as Order & { breeder: { id: string; display_name: string; contact_phone: string | null; whatsapp: string | null } };
  const pays = (payments ?? []) as Payment[];
  const c = commission as Commission | null;
  const canConfirm = ["new_enquiry", "awaiting_payment", "payment_reported"].includes(o.status);
  const transitions: OrderStatus[] = {
    new_enquiry: ["awaiting_payment", "cancelled"],
    awaiting_payment: ["cancelled"],
    payment_reported: ["awaiting_payment", "cancelled"],
    payment_confirmed: ["completed", "refunded"],
    completed: ["refunded"],
    cancelled: [],
    refunded: [],
  }[o.status] as OrderStatus[];
  const expectedCommission = Math.round(o.total_thb * o.commission_rate) / 100;

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-bone-500 hover:text-bone-100">← Orders</Link>
        <PageHeader title={o.reference} description={`Placed ${formatDateTime(o.created_at)}`}>
          <OrderStatusBadge status={o.status} />
        </PageHeader>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-4 p-6">
          <h2 className="text-lg">Order</h2>
          <ul className="divide-y divide-bone-100/6 text-sm">
            {((items ?? []) as unknown as Item[]).map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-2">
                <span>
                  {i.description}
                  {i.animal && <Link href={`/admin/animals/${i.animal.id}`} className="ml-2 text-xs text-forest-300 hover:underline">listing</Link>}
                </span>
                <span>{formatTHB(i.price_thb)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-bone-100/8 pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-bone-500">Total</dt><dd className="font-semibold">{formatTHB(o.total_thb)}</dd></div>
            <div className="flex justify-between"><dt className="text-bone-500">Commission ({Number(o.commission_rate)}%)</dt><dd>{formatTHB(c?.commission_thb ?? expectedCommission)}</dd></div>
            <div className="flex justify-between"><dt className="text-bone-500">Breeder proceeds</dt><dd>{formatTHB(c?.breeder_proceeds_thb ?? o.total_thb - expectedCommission)}</dd></div>
            {c && <div className="flex justify-between"><dt className="text-bone-500">Commission status</dt><dd><Badge tone={c.status === "paid" ? "green" : c.status === "void" ? "grey" : "amber"}>{commissionStatusLabel[c.status]}</Badge></dd></div>}
          </dl>
        </section>

        <section className="card space-y-3 p-6 text-sm">
          <h2 className="text-lg">Customer</h2>
          <p className="text-base">{o.customer_name}</p>
          <p><a href={`tel:${o.customer_phone}`} className="text-forest-300 hover:underline">{o.customer_phone}</a>
            {" · "}<a href={`https://wa.me/${o.customer_phone.replace(/\D/g, "").replace(/^0/, "66")}`} target="_blank" rel="noopener noreferrer" className="text-forest-300 hover:underline">WhatsApp</a></p>
          {o.customer_email && <p><a href={`mailto:${o.customer_email}`} className="text-forest-300 hover:underline">{o.customer_email}</a></p>}
          {o.customer_notes && <p className="whitespace-pre-line rounded-xl bg-ink-950/50 p-3 text-bone-300">{o.customer_notes}</p>}
          <h2 className="pt-3 text-lg">Breeder</h2>
          <p><Link href={`/admin/breeders/${o.breeder.id}`} className="hover:text-forest-300">{o.breeder.display_name}</Link></p>
          {o.breeder.contact_phone && <p className="text-bone-500">{o.breeder.contact_phone}</p>}
        </section>
      </div>

      <section className="card p-6">
        <h2 className="mb-4 text-lg">Payments</h2>
        {pays.length === 0 ? <p className="text-sm text-bone-500">No payment reported yet.</p> : (
          <ul className="divide-y divide-bone-100/6 text-sm">
            {pays.map((p) => (
              <li key={p.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={p.status === "confirmed" ? "green" : p.status === "rejected" ? "red" : "amber"}>{p.status}</Badge>
                  <span>{formatTHB(p.amount_thb)} via {p.method}</span>
                  <span className="text-bone-500">reported {formatDateTime(p.reported_at)}</span>
                  {p.breeder_acknowledged_at && <Badge tone="green">Breeder confirms receipt</Badge>}
                </div>
                {p.customer_reference && <p className="text-bone-300">Transfer ref: <span className="font-mono">{p.customer_reference}</span></p>}
                {p.customer_note && <p className="text-bone-300">{p.customer_note}</p>}
                {p.evidence_path && <p>Slip:<DocumentLink kind="evidence" path={p.evidence_path} label="View screenshot" /> <span className="text-xs text-bone-500">(supporting evidence only)</span></p>}
                {p.verified_at && <p className="text-xs text-bone-500">Verified {formatDateTime(p.verified_at)}{p.received_amount_thb ? ` · received ${formatTHB(p.received_amount_thb)}` : ""}{p.verification_note ? ` · ${p.verification_note}` : ""}</p>}
              </li>
            ))}
          </ul>
        )}

        {canConfirm && (
          <div className="mt-6 rounded-2xl border border-forest-500/30 bg-forest-900/20 p-5">
            <h3 className="mb-1 font-sans font-semibold">Confirm payment received</h3>
            <p className="mb-4 text-sm text-bone-300">Only confirm after you or the breeder have checked the money is in the breeder&apos;s account. A screenshot alone is not proof.</p>
            <ActionForm action={confirmPaymentAction.bind(null, o.id)} submitLabel="Confirm payment" pendingText="Confirming…" className="space-y-4"
              confirm={`Confirm ${formatTHB(o.total_thb)} was received? This marks the animal sold and records commission.`}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="received_amount">Amount received (THB)</label>
                  <input className="input" id="received_amount" name="received_amount" type="number" step="0.01" defaultValue={o.total_thb} required />
                </div>
                <div>
                  <label className="label" htmlFor="note">Verification note</label>
                  <input className="input" id="note" name="note" placeholder="e.g. Dave confirmed in K PLUS 14:20" />
                </div>
              </div>
              <label className="flex items-start gap-2 text-sm text-bone-300">
                <input type="checkbox" name="verified" className="checkbox mt-0.5" required />
                I have verified the money was received in the breeder&apos;s account.
              </label>
            </ActionForm>
          </div>
        )}
      </section>

      {transitions.length > 0 && (
        <section className="card p-6">
          <h2 className="mb-4 text-lg">Update status</h2>
          <ActionForm action={setOrderStatusAction.bind(null, o.id)} submitLabel="Update order" className="grid gap-4 sm:grid-cols-[200px_1fr_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="status">New status</label>
              <select className="input" id="status" name="status">
                {transitions.map((t) => (
                  <option key={t} value={t}>
                    {t === "awaiting_payment" && o.status === "payment_reported" ? "Payment not received — back to awaiting" : orderStatusLabel[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="status-note">Note</label>
              <input className="input" id="status-note" name="note" placeholder="Reason (saved in history)" />
            </div>
          </ActionForm>
          <p className="hint mt-2">Cancelling releases the animal back to the marketplace. Refunding voids outstanding commission and hides the animal.</p>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg">History</h2>
          <ol className="space-y-3 border-l border-bone-100/10 pl-4 text-sm">
            {((history ?? []) as History[]).map((h) => (
              <li key={h.id}>
                <p><span className="text-bone-100">{orderStatusLabel[h.to_status]}</span>{h.note && <span className="text-bone-500"> — {h.note}</span>}</p>
                <p className="text-xs text-bone-500">{formatDateTime(h.created_at)}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg">Internal notes</h2>
          <ActionForm action={saveOrderNotesAction.bind(null, o.id)} submitLabel="Save notes" submitClassName="btn btn-secondary btn-sm">
            <textarea name="admin_notes" className="input min-h-28" defaultValue={o.admin_notes ?? ""} />
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
