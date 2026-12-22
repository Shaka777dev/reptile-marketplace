import Link from "next/link";
import { PageHeader } from "@/components/manage/ui";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Row = { id: string; business_name: string; contact_name: string; email: string; location: string | null; status: string; created_at: string };
const tone = { submitted: "amber", approved: "green", rejected: "grey", spam: "red" } as const;
const label = { submitted: "To review", approved: "Approved", rejected: "Declined", spam: "Spam" } as const;

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status && sp.status in label ? sp.status : "submitted";
  const supabase = await createClient();
  const { data } = await supabase.from("operator_applications")
    .select("id, business_name, contact_name, email, location, status, created_at")
    .eq("status", status).order("created_at", { ascending: false }).limit(300);
  const rows = (data ?? []) as Row[];

  return (
    <div className="space-y-6">
      <PageHeader title="Applications" description="Tour operators who applied on the Join page. Nothing is created until you approve." />
      <div className="flex flex-wrap gap-2 text-sm">
        {Object.entries(label).map(([v, l]) => (
          <Link key={v} href={`/manage/applications?status=${v}`}
            className={`rounded-md px-3 py-2 ${status === v ? "bg-cobalt-soft font-semibold text-cobalt-deep" : "text-ink-700 hover:bg-ink-100"}`}>{l}</Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="card p-10 text-center text-ink-500">Nothing here. Share <strong>/join</strong> with operators to get applications.</div>
      ) : (
        <div className="card divide-y divide-ink-100">
          {rows.map((r) => (
            <Link key={r.id} href={`/manage/applications/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-ink-100/50">
              <div>
                <p className="font-medium">{r.business_name}</p>
                <p className="text-sm text-ink-500">{r.contact_name}, {r.email}{r.location ? `, ${r.location}` : ""}</p>
              </div>
              <div className="text-right text-sm text-ink-500">
                <Badge tone={tone[r.status as keyof typeof tone]}>{label[r.status as keyof typeof label]}</Badge>
                <p className="mt-1">{formatDateTime(r.created_at)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
