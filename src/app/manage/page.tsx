import Link from "next/link";
import { PageHeader, Stat } from "@/components/manage/ui";
import { BookingStatusBadge } from "@/components/ui/badge";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { addDays, bangkokToday, formatDay, formatTHB, guestsLabel } from "@/lib/format";
import { reconcilePendingCardBookings } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";
import type { Booking } from "@/lib/types";

type Stats = Record<string, number>;

export default async function Overview() {
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  await reconcilePendingCardBookings(m.operatorId ?? undefined).catch(() => {});
  const supabase = await createClient();
  await supabase.rpc("expire_stale_bookings");
  const today = bangkokToday();
  const [{ data: stats }, { data: upcoming }, { data: reported }] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("bookings").select("*").in("status", ["confirmed", "payment_reported"]).gte("tour_date", today).lte("tour_date", addDays(today, 14)).order("tour_date").limit(40),
    supabase.from("bookings").select("id").eq("status", "payment_reported"),
  ]);
  const s = (stats ?? {}) as Stats;
  const rows = (upcoming ?? []) as Booking[];

  return (
    <div>
      <PageHeader title={tr("Overview")} description={m.isAdmin ? "All operators" : tr("Your bookings at a glance")}>
        <Link href="/manage/bookings" className="btn btn-secondary btn-sm">{tr("All bookings")}</Link>
      </PageHeader>

      {(reported?.length ?? 0) > 0 && (
        <Link href="/manage/bookings?status=payment_reported" className="mb-6 block rounded-2xl bg-sky-50 p-4 text-sm text-sky-800 ring-1 ring-sky-200">
          {tr("{n} PromptPay payment(s) reported. Check your bank account and confirm", { n: reported!.length })} →
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("Upcoming bookings")} value={s.bookings_upcoming ?? 0} hint={tr("{n} guests", { n: s.guests_upcoming ?? 0 })} />
        <Stat label={tr("Sales this month")} value={formatTHB(s.sales_this_month)} tone="green" />
        <Stat label={tr("Total sales")} value={formatTHB(s.sales_value)} hint={tr("{n} paid bookings", { n: s.bookings_paid ?? 0 })} />
        <Stat label={m.isAdmin ? "Commission outstanding" : tr("Fees owed")} value={formatTHB(s.commission_outstanding)} hint={tr("{amount} paid", { amount: formatTHB(s.commission_collected) })} tone={s.commission_outstanding ? "amber" : undefined} />
        {m.isAdmin && <Stat label="Operators" value={s.operators_total ?? 0} hint={`${s.operators_active ?? 0} active`} />}
        {m.isAdmin && <Stat label="Live tours" value={s.tours_active ?? 0} />}
        {m.isAdmin && <Stat label="Commission earned" value={formatTHB(s.commission_earned)} />}
      </div>

      <section className="mt-10">
        <h2 className="mb-4 text-xl">{tr("Next 14 days")}</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>{tr("Date")}</th><th>{tr("Tour")}</th><th>{tr("Lead guest")}</th><th>{tr("Guests")}</th><th>{tr("Pickup")}</th><th>{tr("Status")}</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-ink-500">{tr("No upcoming bookings yet.")}</td></tr>}
              {rows.map((b) => (
                <tr key={b.id}>
                  <td className="whitespace-nowrap font-medium">{formatDay(b.tour_date)}</td>
                  <td>{b.tour_title}</td>
                  <td><Link href={`/manage/bookings/${b.id}`} className="text-sky-700 hover:underline">{b.customer_name}</Link><div className="text-xs text-ink-500">{b.customer_country}</div></td>
                  <td>{guestsLabel(b.adults, b.children)}</td>
                  <td className="text-ink-500">{b.pickup_location ?? "—"}</td>
                  <td><BookingStatusBadge status={b.status} lang={lang} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
