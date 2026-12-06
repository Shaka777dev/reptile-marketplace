import { NextResponse, type NextRequest } from "next/server";
import { getAvailability } from "@/lib/queries";

/** GET /api/availability?tour=UUID&from=YYYY-MM-DD&to=YYYY-MM-DD (max ~3 months) */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const tour = sp.get("tour") ?? "";
  const from = sp.get("from") ?? "";
  const to = sp.get("to") ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!/^[0-9a-f-]{36}$/i.test(tour) || !day.test(from) || !day.test(to)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const span = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (span < 0 || span > 100) return NextResponse.json({ error: "Range too large" }, { status: 400 });
  const days = await getAvailability(tour, from, to);
  return NextResponse.json({ days }, { headers: { "Cache-Control": "no-store" } });
}
