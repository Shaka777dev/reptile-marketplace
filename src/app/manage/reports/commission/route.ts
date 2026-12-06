import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { csvResponse, toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";

/** Monthly commission statement for one operator — attach to your invoice. */
export async function GET(request: NextRequest) {
  const { profile } = await getSession();
  if (!profile || !["admin", "operator"].includes(profile.role)) return new Response("Not authorised", { status: 403 });
  const operator = request.nextUrl.searchParams.get("operator") ?? "";
  const month = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(operator) || !/^\d{4}-\d{2}$/.test(month)) return new Response("Bad request", { status: 400 });
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - 7 * 3600 * 1000).toISOString(); // Bangkok month boundaries
  const end = new Date(Date.UTC(y, m, 1) - 7 * 3600 * 1000).toISOString();
  const supabase = await createClient();
  const [{ data: op }, { data }] = await Promise.all([
    supabase.from("operators").select("name").eq("id", operator).maybeSingle(),
    supabase.from("commissions").select("*, booking:booking_id(reference, tour_title, tour_date, customer_name, payment_method)")
      .eq("operator_id", operator).gte("earned_at", start).lt("earned_at", end).order("earned_at"),
  ]);
  if (!op) return new Response("Not found", { status: 404 });
  type Row = { status: string; sale_amount_thb: number; rate: number; commission_thb: number; earned_at: string; booking: { reference: string; tour_title: string; tour_date: string; customer_name: string; payment_method: string } | null };
  const rows = (data ?? []) as Row[];
  const due = rows.filter((r) => r.status !== "void").reduce((s, r) => s + Number(r.commission_thb), 0);
  return csvResponse(toCsv([
    [`Commission statement — ${op.name} — ${month}`],
    [],
    ["Booking", "Tour", "Tour date", "Lead guest", "Paid by", "Paid on", "Booking value THB", "Rate %", "Commission THB", "Status"],
    ...rows.map((r) => [r.booking?.reference, r.booking?.tour_title, r.booking?.tour_date, r.booking?.customer_name, r.booking?.payment_method, r.earned_at.slice(0, 10), r.sale_amount_thb, r.rate, r.commission_thb, r.status]),
    [],
    ["", "", "", "", "", "", "", "Total commission", due.toFixed(2)],
  ]), `commission-${op.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${month}.csv`);
}
