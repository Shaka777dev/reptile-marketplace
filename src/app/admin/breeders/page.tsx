import Link from "next/link";
import { PageHeader } from "@/components/admin/stat";
import { Badge } from "@/components/ui/badge";
import { formatTHB, verificationLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Breeder } from "@/lib/types";

type Summary = { breeder_id: string; commission_rate: number; sales_count: number; sales_total: number; commission_outstanding: number };

export default async function AdminBreedersPage() {
  const supabase = await createClient();
  const [{ data: breeders }, { data: summary }] = await Promise.all([
    supabase.from("breeders").select("*").order("display_name"),
    supabase.rpc("breeder_sales_summary"),
  ]);
  const byId = new Map(((summary ?? []) as Summary[]).map((s) => [s.breeder_id, s]));
  const statusTone = { active: "green", pending: "amber", suspended: "red" } as const;

  return (
    <div>
      <PageHeader title="Breeders" description="Register, approve and manage breeders">
        <Link href="/admin/breeders/new" className="btn btn-primary btn-sm">Register breeder</Link>
      </PageHeader>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Breeder</th><th>Status</th><th>Verification</th><th>Commission</th><th>Sales</th><th>Outstanding</th></tr></thead>
          <tbody>
            {((breeders ?? []) as Breeder[]).map((b) => {
              const s = byId.get(b.id);
              return (
                <tr key={b.id}>
                  <td>
                    <Link href={`/admin/breeders/${b.id}`} className="font-medium hover:text-forest-300">{b.display_name}</Link>
                    <div className="text-xs text-bone-500">{b.location}</div>
                    {b.is_demo && <Badge tone="amber">Demo</Badge>}
                  </td>
                  <td><Badge tone={statusTone[b.status]}>{b.status}</Badge></td>
                  <td className="text-xs text-bone-300">{verificationLabel[b.verification_status]}</td>
                  <td>{s ? `${Number(s.commission_rate)}%` : "—"}</td>
                  <td>{s?.sales_count ?? 0} · {formatTHB(s?.sales_total ?? 0)}</td>
                  <td className={s?.commission_outstanding ? "text-amber-glow" : ""}>{formatTHB(s?.commission_outstanding ?? 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
