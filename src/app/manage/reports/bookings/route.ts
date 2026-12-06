import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { csvResponse, toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";
import type { Booking } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { profile } = await getSession();
  if (!profile || !["admin", "operator"].includes(profile.role)) return new Response("Not authorised", { status: 403 });
  const sp = request.nextUrl.searchParams;
  const supabase = await createClient(); // RLS limits operators to their own bookings
  let q = supabase.from("bookings").select("*, operator:operator_id(name)").order("tour_date").limit(5000);
  if (sp.get("from")) q = q.gte("tour_date", sp.get("from")!);
  if (sp.get("to")) q = q.lte("tour_date", sp.get("to")!);
  if (sp.get("status") && sp.get("status") !== "active") q = q.eq("status", sp.get("status")!);
  if (sp.get("status") === "active") q = q.in("status", ["pending_payment", "payment_reported", "confirmed"]);
  if (sp.get("operator")) q = q.eq("operator_id", sp.get("operator")!);
  const { data } = await q;
  const rows = (data ?? []) as (Booking & { operator: { name: string } | null })[];
  return csvResponse(toCsv([
    ["Reference", "Operator", "Tour", "Tour date", "Adults", "Children", "Total THB", "Method", "Status", "Lead guest", "Email", "Phone", "Country", "Pickup", "Notes", "Booked at", "Paid at"],
    ...rows.map((b) => [b.reference, b.operator?.name, b.tour_title, b.tour_date, b.adults, b.children, b.total_thb, b.payment_method, b.status,
      b.customer_name, b.customer_email, b.customer_phone, b.customer_country, b.pickup_location, b.customer_notes, b.created_at, b.paid_at]),
  ]), `bookings-${new Date().toISOString().slice(0, 10)}.csv`);
}
