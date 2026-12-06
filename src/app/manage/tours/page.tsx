import Link from "next/link";
import { Notice, PageHeader } from "@/components/manage/ui";
import { TourStatusBadge } from "@/components/ui/badge";
import { requireManager } from "@/lib/auth";
import { formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Tour } from "@/lib/types";

type Row = Tour & { operator: { name: string; slug: string } | null; images: { id: string }[] };

export default async function ToursPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const m = await requireManager();
  const { deleted } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("tours").select("*, operator:operator_id(name, slug), images:tour_images(id)").order("operator_id").order("sort_order");
  const rows = (data ?? []) as unknown as Row[];
  return (
    <div>
      <PageHeader title="Tours" description={`${rows.length} tour${rows.length === 1 ? "" : "s"}`}>
        <Link href="/manage/tours/new" className="btn btn-primary btn-sm">Add tour</Link>
      </PageHeader>
      {deleted && <Notice>Tour deleted.</Notice>}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Tour</th>{m.isAdmin && <th>Operator</th>}<th>Adult price</th><th>Spots / day</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-ink-500">No tours yet.</td></tr>}
            {rows.map((t) => (
              <tr key={t.id}>
                <td><Link href={`/manage/tours/${t.id}`} className="font-medium hover:text-sky-700">{t.title}</Link><div className="text-xs text-ink-500">{t.images.length} photo{t.images.length === 1 ? "" : "s"}</div></td>
                {m.isAdmin && <td className="text-ink-700">{t.operator?.name}</td>}
                <td>{formatTHB(t.price_thb)}</td>
                <td>{t.daily_capacity}</td>
                <td><TourStatusBadge status={t.status} /></td>
                <td>{t.status === "active" && t.operator && <Link href={`/${t.operator.slug}/${t.slug}`} target="_blank" className="text-xs text-sky-700">View ↗</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
