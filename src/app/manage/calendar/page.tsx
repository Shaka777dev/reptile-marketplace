import Link from "next/link";
import { blockDateAction, unblockDateAction } from "@/app/actions/manage";
import { PageHeader } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { bangkokToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type SP = Promise<{ operator?: string; month?: string }>;
type CalRow = { day: string; tour_id: string | null; tour_title: string; bookings: number; guests: number };
type Block = { id: string; day: string; tour_id: string | null; reason: string | null };

function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function CalendarPage({ searchParams }: { searchParams: SP }) {
  const m = await requireManager();
  const sp = await searchParams;
  const { lang, tr } = await getTranslator();
  const supabase = await createClient();
  const { data: operators } = m.isAdmin ? await supabase.from("operators").select("id, name").order("name") : { data: null };
  const operatorId = m.isAdmin ? sp.operator || operators?.[0]?.id : m.operatorId!;

  if (!operatorId) return <div><PageHeader title={tr("Calendar")} /><p className="card p-6 text-ink-500">Add an operator first.</p></div>;

  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : bangkokToday().slice(0, 7);
  const [y, mo] = month.split("-").map(Number);
  const first = `${month}-01`;
  const last = `${month}-${String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, "0")}`;

  const [{ data: cal }, { data: blocks }, { data: tours }] = await Promise.all([
    supabase.rpc("operator_calendar", { p_operator_id: operatorId, p_from: first, p_to: last }),
    supabase.from("blocked_dates").select("id, day, tour_id, reason").eq("operator_id", operatorId).gte("day", first).lte("day", last),
    supabase.from("tours").select("id, title, daily_capacity").eq("operator_id", operatorId).neq("status", "archived").order("sort_order"),
  ]);
  const tourName = new Map((tours ?? []).map((t) => [t.id, t.title]));
  const byDay = new Map<string, CalRow[]>();
  for (const r of (cal ?? []) as CalRow[]) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  const blocksByDay = new Map<string, Block[]>();
  for (const b of (blocks ?? []) as Block[]) blocksByDay.set(b.day, [...(blocksByDay.get(b.day) ?? []), b]);

  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const today = bangkokToday();
  const q = (mm: string) => `?month=${mm}${m.isAdmin ? `&operator=${operatorId}` : ""}`;
  const label = new Date(first + "T00:00:00Z").toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <PageHeader title={tr("Calendar")} description={tr("Booked guests per day, and days you're closed")}>
        {m.isAdmin && (
          <form className="flex gap-2">
            <input type="hidden" name="month" value={month} />
            <select name="operator" aria-label="Operator" defaultValue={operatorId} className="input w-56">{(operators ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            <button className="btn btn-secondary btn-sm">Show</button>
          </form>
        )}
      </PageHeader>

      <section className="card p-5">
        <h2 className="mb-4 text-xl">{tr("Close dates")}</h2>
        <ActionForm action={blockDateAction.bind(null, operatorId)} submitLabel={tr("Close these dates")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1.3fr_auto] lg:items-end">
          <label><span className="label">{tr("From")}</span><input type="date" name="from" className="input" required /></label>
          <label><span className="label">{tr("To")}</span><input type="date" name="to" className="input" /></label>
          <label><span className="label">{tr("Applies to")}</span><select name="tour_id" className="input"><option value="">{tr("All tours")}</option>{(tours ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
          <label><span className="label">{tr("Reason (private)")}</span><input name="reason" className="input" placeholder={tr("e.g. Boat maintenance")} /></label>
        </ActionForm>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <Link href={q(shiftMonth(month, -1))} className="btn btn-ghost btn-sm">{tr("Prev")}</Link>
          <h2 className="text-xl">{label}</h2>
          <Link href={q(shiftMonth(month, 1))} className="btn btn-ghost btn-sm">{tr("Next")}</Link>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm text-ink-500">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-1">{tr(d)}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <div key={`x${i}`} />;
            const rows = byDay.get(day) ?? [];
            const bl = blocksByDay.get(day) ?? [];
            const allClosed = bl.some((b) => !b.tour_id);
            return (
              <div key={day} className={`min-h-24 rounded border p-1.5 text-left text-[13px] ${allClosed ? "border-red-200 bg-red-50" : day === today ? "border-ink-950" : "border-ink-100"} ${day < today && !allClosed ? "bg-porcelain text-ink-500" : ""}`}>
                <Link href={`/manage/bookings?from=${day}&to=${day}${m.isAdmin ? `&operator=${operatorId}` : ""}`} className="font-semibold hover:underline">{Number(day.slice(8))}</Link>
                {rows.map((r) => <p key={r.tour_id ?? r.tour_title} className="mt-1 truncate rounded-sm bg-paid-soft px-1 text-[#064b34]" title={r.tour_title}><strong className="font-semibold">{r.guests}</strong> {r.tour_title}</p>)}
                {bl.map((b) => (
                  <form key={b.id} action={unblockDateAction.bind(null, b.id)} className="mt-1 flex items-center justify-between gap-1 rounded bg-red-100 px-1 text-red-800">
                    <span className="truncate" title={b.reason ?? ""}>{tr("Closed")}{b.tour_id ? `: ${tourName.get(b.tour_id) ?? tr("tour")}` : ""}</span>
                    <button title={tr("Re-open")} className="shrink-0 font-bold">×</button>
                  </form>
                ))}
              </div>
            );
          })}
        </div>
        <p className="hint mt-3">{tr("Green = confirmed guests. Click a date to see its bookings. Click × to re-open a closed day.")}</p>
      </section>
    </div>
  );
}
