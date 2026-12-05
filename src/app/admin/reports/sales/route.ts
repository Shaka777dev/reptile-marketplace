import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function csv(rows: (string | number | null | undefined)[][]) {
  return rows
    .map((r) => r.map((v) => {
      const s = v === null || v === undefined ? "" : String(v);
      // Neutralise spreadsheet formula injection and quote everything.
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    }).join(","))
    .join("\r\n");
}

export async function GET(request: NextRequest) {
  const { profile } = await getSession();
  if (profile?.role !== "admin") return new NextResponse("Not authorised", { status: 403 });
  const supabase = await createClient();
  const type = request.nextUrl.searchParams.get("type");
  const stamp = new Date().toISOString().slice(0, 10);

  if (type === "commission_payments") {
    const { data } = await supabase.from("commission_payments").select("*, breeder:breeder_id(display_name)").order("paid_on");
    const body = csv([
      ["Paid on", "Breeder", "Amount THB", "Method", "Reference", "Notes"],
      ...(data ?? []).map((p) => [p.paid_on, p.breeder?.display_name, p.amount_thb, p.method, p.reference, p.notes]),
    ]);
    return new NextResponse("﻿" + body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="commission-payments-${stamp}.csv"` },
    });
  }

  const { data } = await supabase
    .from("orders")
    .select("reference, created_at, payment_confirmed_at, completed_at, status, customer_name, customer_phone, total_thb, commission_rate, breeder:breeder_id(display_name), items:order_items(description), commission:commissions(commission_thb, breeder_proceeds_thb, status, paid_at)")
    .order("created_at");
  type Row = {
    reference: string; created_at: string; payment_confirmed_at: string | null; completed_at: string | null; status: string;
    customer_name: string; customer_phone: string; total_thb: number; commission_rate: number;
    breeder: { display_name: string } | null; items: { description: string }[];
    commission: { commission_thb: number; breeder_proceeds_thb: number; status: string; paid_at: string | null }[] | { commission_thb: number; breeder_proceeds_thb: number; status: string; paid_at: string | null } | null;
  };
  const body = csv([
    ["Order", "Placed", "Payment confirmed", "Completed", "Status", "Breeder", "Animal", "Customer", "Phone", "Sale THB", "Commission %", "Commission THB", "Breeder proceeds THB", "Commission status", "Commission paid at"],
    ...((data ?? []) as unknown as Row[]).map((o) => {
      const c = Array.isArray(o.commission) ? o.commission[0] : o.commission;
      return [
        o.reference, o.created_at, o.payment_confirmed_at, o.completed_at, o.status, o.breeder?.display_name,
        o.items.map((i) => i.description).join("; "), o.customer_name, o.customer_phone, o.total_thb, o.commission_rate,
        c?.commission_thb, c?.breeder_proceeds_thb, c?.status, c?.paid_at,
      ];
    }),
  ]);
  return new NextResponse("﻿" + body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sales-${stamp}.csv"` },
  });
}
