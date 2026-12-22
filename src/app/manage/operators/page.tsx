import Link from "next/link";
import { PageHeader } from "@/components/manage/ui";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { formatTHB, operatorStatusLabel, verificationLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Operator } from "@/lib/types";

type Summary = { operator_id: string; commission_rate: number; bookings: number; sales_total: number; commission_outstanding: number };
type Pay = { operator_id: string; stripe_key_hint: string | null; promptpay_id: string | null };

export default async function OperatorsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: ops }, { data: summary }, { data: pay }] = await Promise.all([
    supabase.from("operators").select("*").order("name"),
    supabase.rpc("operator_commission_summary"),
    supabase.from("operator_private").select("operator_id, stripe_key_hint, promptpay_id"),
  ]);
  const s = new Map(((summary ?? []) as Summary[]).map((r) => [r.operator_id, r]));
  const p = new Map(((pay ?? []) as Pay[]).map((r) => [r.operator_id, r]));
  const tone = { active: "green", pending: "amber", suspended: "red" } as const;
  return (
    <div>
      <PageHeader title="Operators" description="Licensed, insured tour operators using the platform">
        <Link href="/manage/operators/new" className="btn btn-primary btn-sm">Add operator</Link>
      </PageHeader>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Operator</th><th>Status</th><th>Payments</th><th>Commission</th><th>Sales</th><th>Owed</th></tr></thead>
          <tbody>
            {((ops ?? []) as Operator[]).map((o) => {
              const sm = s.get(o.id); const pm = p.get(o.id);
              return (
                <tr key={o.id}>
                  <td><Link href={`/manage/operators/${o.id}`} className="font-medium hover:text-hibiscus">{o.name}</Link><div className="text-sm text-ink-500">/{o.slug}, {o.location}</div>{o.is_demo && <Badge tone="amber">Demo</Badge>}</td>
                  <td className="space-y-1"><Badge tone={tone[o.status]}>{operatorStatusLabel[o.status]}</Badge><div className="text-sm text-ink-500">{verificationLabel[o.verification_status]}</div></td>
                  <td className="text-sm">{pm?.stripe_key_hint ? "Card on" : "No card"}, {pm?.promptpay_id ? "PromptPay on" : "no PromptPay"}</td>
                  <td>{sm ? `${Number(sm.commission_rate)}%` : "—"}</td>
                  <td>{sm?.bookings ?? 0}, {formatTHB(sm?.sales_total ?? 0)}</td>
                  <td className={sm?.commission_outstanding ? "text-amber-800" : ""}>{formatTHB(sm?.commission_outstanding ?? 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
