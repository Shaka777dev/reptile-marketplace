import Link from "next/link";
import { PageHeader } from "@/components/manage/ui";
import { BookingStatusBadge } from "@/components/ui/badge";
import { requireManager } from "@/lib/auth";
import { bookingStatusLabel, formatDateTime, formatDay, formatTHB, guestsLabel } from "@/lib/format";
import { reconcilePendingCardBookings } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";
import type { Booking, BookingStatus } from "@/lib/types";
import { getTranslator } from "@/lib/lang";

type SP = Promise<{ status?: string; q?: string; from?: string; to?: string; operator?: string; tour?: string }>;
type Row = Booking & { operator: { name: string } | null };

export default async function BookingsPage({ searchParams }: { searchParams: SP }) {
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  const sp = await searchParams;
  await reconcilePendingCardBookings(m.operatorId ?? undefined).catch(() => {});
  const supabase = await createClient();
  await supabase.rpc("expire_stale_bookings");

  let q = supabase.from("bookings").select("*, operator:operator_id(name)").order("tour_date", { ascending: sp.from ? true : false }).order("created_at", { ascending: false }).limit(300);
  if (sp.status === "active") q = q.in("status", ["pending_payment", "payment_reported", "confirmed"]);
  else if (sp.status && sp.status in bookingStatusLabel) q = q.eq("status", sp.status);
  if (sp.from) q = q.gte("tour_date", sp.from);
  if (sp.to) q = q.lte("tour_date", sp.to);
  if (sp.operator && m.isAdmin) q = q.eq("operator_id", sp.operator);
  if (sp.tour) q = q.eq("tour_id", sp.tour);
  if (sp.q) {
    const t = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`reference.ilike.%${t}%,customer_name.ilike.%${t}%,customer_email.ilike.%${t}%,customer_phone.ilike.%${t}%`);
  }
  const [{ data }, { data: operators }] = await Promise.all([
    q,
    m.isAdmin ? supabase.from("operators").select("id, name").order("name") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div>
      <PageHeader title={tr("Bookings")} description={tr("{n} shown", { n: rows.length })}>
        <a href={`/manage/reports/bookings?${exportQs}`} className="btn btn-secondary btn-sm">{tr("Export CSV")}</a>
      </PageHeader>
      <form className="mb-6 flex flex-wrap gap-2">
        <input name="q" aria-label={tr("Name, email, phone, reference")} defaultValue={sp.q} placeholder={tr("Name, email, phone, reference")} className="input w-60" />
        <select name="status" aria-label={tr("Status")} defaultValue={sp.status ?? ""} className="input w-48">
          <option value="">{tr("All statuses")}</option>
          <option value="active">{tr("Active")}</option>
          {(Object.keys(bookingStatusLabel) as BookingStatus[]).map((s) => <option key={s} value={s}>{tr(bookingStatusLabel[s])}</option>)}
        </select>
        <input type="date" name="from" defaultValue={sp.from} className="input w-40" aria-label={tr("Tour date from")} />
        <input type="date" name="to" defaultValue={sp.to} className="input w-40" aria-label={tr("Tour date to")} />
        {m.isAdmin && (
          <select name="operator" aria-label="Operator" defaultValue={sp.operator ?? ""} className="input w-48">
            <option value="">All operators</option>
            {(operators ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        )}
        <button className="btn btn-secondary">{tr("Filter")}</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>{tr("Tour date")}</th><th>{tr("Booking")}</th><th>{tr("Lead guest")}</th><th>{tr("Guests")}</th><th>{tr("Total")}</th><th>{tr("Paid by")}</th><th>{tr("Status")}</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-ink-500">{tr("No bookings found.")}</td></tr>}
            {rows.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap font-medium">{formatDay(b.tour_date)}</td>
                <td className="min-w-60">
                  <Link href={`/manage/bookings/${b.id}`} className="nums text-hibiscus hover:underline">{b.reference}</Link>
                  <div className="text-sm text-ink-500">{b.tour_title}{m.isAdmin && b.operator ? `, ${b.operator.name}` : ""}</div>
                  <div className="text-sm text-ink-500">{tr("Booked")} {formatDateTime(b.created_at)}</div>
                </td>
                <td>{b.customer_name}<div className="text-sm text-ink-500">{b.customer_email}</div></td>
                <td className="whitespace-nowrap">{guestsLabel(b.adults, b.children)}</td>
                <td>{formatTHB(b.total_thb)}</td>
                <td className="text-sm">{b.payment_method === "card" ? tr("Card") : "PromptPay"}</td>
                <td><BookingStatusBadge status={b.status} lang={lang} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
