import Link from "next/link";
import { generateInvoicesAction } from "@/app/actions/manage";
import { PageHeader, Stat } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { InvoiceStatusBadge } from "@/components/ui/badge";
import { PAUSE_AFTER_DAYS } from "@/config/pricing";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { addDays, bangkokToday, formatDay, formatPeriod, formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { PlatformInvoice } from "@/lib/types";

type Row = PlatformInvoice & { operator: { name: string } | null };

function previousMonth(today: string) {
  const [y, m] = today.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const m = await requireManager();
  const sp = await searchParams;
  const { lang, tr } = await getTranslator();
  const supabase = await createClient();
  let q = supabase.from("platform_invoices").select("*, operator:operator_id(name)").order("issued_at", { ascending: false }).limit(500);
  if (sp.status && ["open", "payment_reported", "paid", "void"].includes(sp.status)) q = q.eq("status", sp.status);
  else q = q.neq("status", "void");
  const { data } = await q;
  const rows = (data ?? []) as Row[];
  const today = bangkokToday();
  const unpaid = rows.filter((r) => r.status === "open" || r.status === "payment_reported");
  const owed = unpaid.reduce((t, r) => t + Number(r.total_thb), 0);
  const overdue = rows.filter((r) => r.status === "open" && r.due_on < today);

  return (
    <div className="space-y-8">
      <PageHeader
        title={tr("Invoices")}
        description={m.isAdmin
          ? "One invoice per operator per month: their booking fees plus any monthly plan fee."
          : tr("Your monthly bill from BeyondStride Booking: booking fees plus any monthly plan fee.")}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={m.isAdmin ? "Waiting to be paid" : tr("To pay")} value={formatTHB(owed)} tone={owed ? "amber" : "green"} hint={tr(unpaid.length === 1 ? "{n} invoice" : "{n} invoices", { n: unpaid.length })} />
        <Stat label={tr("Overdue")} value={overdue.length} tone={overdue.length ? "amber" : undefined}
          hint={tr("Booking pages pause {n} days after the due date", { n: PAUSE_AFTER_DAYS })} />
        <Stat label={tr("Paid")} value={formatTHB(rows.filter((r) => r.status === "paid").reduce((t, r) => t + Number(r.total_thb), 0))} tone="green" />
      </div>

      {m.isAdmin && (
        <section className="card p-6">
          <h2 className="mb-1 text-xl">Create monthly invoices</h2>
          <p className="mb-4 text-sm text-ink-500">Do this at the start of each month for the month before. Safe to run again: operators already invoiced for that month are skipped.</p>
          <ActionForm action={generateInvoicesAction} submitLabel="Create invoices" pendingText="Creating…" className="flex flex-wrap items-end gap-3">
            <div><label className="label" htmlFor="period">Month</label><input className="input" id="period" name="period" type="month" defaultValue={previousMonth(today)} max={today.slice(0, 7)} required /></div>
          </ActionForm>
        </section>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {[["", "All"], ["open", "Awaiting payment"], ["payment_reported", "Payment reported"], ["paid", "Paid"], ["void", "Cancelled"]].map(([v, label]) => (
          <Link key={v} href={v ? `/manage/invoices?status=${v}` : "/manage/invoices"}
            className={`rounded-full px-3 py-1 ${(sp.status ?? "") === v ? "bg-ink-950 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-300/60"}`}>{tr(label)}</Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card p-10 text-center text-ink-500">{tr("No invoices yet.")}{m.isAdmin ? " Create them for last month above." : ""}</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-ink-100 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr><th className="p-4">{tr("Invoice")}</th>{m.isAdmin && <th className="p-4">Operator</th>}<th className="p-4">{tr("Month")}</th><th className="p-4 text-right">{tr("Total")}</th><th className="p-4">{tr("Due")}</th><th className="p-4">{tr("Status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((r) => {
                const isOverdue = r.status === "open" && r.due_on < today;
                const pausesOn = addDays(r.due_on, PAUSE_AFTER_DAYS + 1);
                return (
                  <tr key={r.id} className="hover:bg-ink-100/50">
                    <td className="p-4"><Link href={`/manage/invoices/${r.id}`} className="font-medium text-sky-700 hover:underline">{r.number}</Link></td>
                    {m.isAdmin && <td className="p-4">{r.operator?.name}</td>}
                    <td className="p-4">{formatPeriod(r.period)}</td>
                    <td className="p-4 text-right font-medium">{formatTHB(r.total_thb)}</td>
                    <td className="p-4">{formatDay(r.due_on)}{isOverdue && <span className="block text-xs text-red-700">{pausesOn <= today ? tr("Booking page paused") : tr("Pauses {date}", { date: formatDay(pausesOn) })}</span>}</td>
                    <td className="p-4"><InvoiceStatusBadge status={r.status} overdue={isOverdue} lang={lang} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
