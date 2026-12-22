import { markEnquiryHandledAction } from "@/app/actions/manage";
import { PageHeader } from "@/components/manage/ui";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Row = { id: string; name: string; email: string | null; phone: string | null; message: string; status: "new" | "handled"; created_at: string; operator: { name: string } | null };

export default async function EnquiriesPage() {
  const m = await requireManager();
  const { tr } = await getTranslator();
  const supabase = await createClient();
  const { data } = await supabase.from("enquiries").select("*, operator:operator_id(name)").order("status").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as unknown as Row[];
  return (
    <div className="max-w-4xl">
      <PageHeader title={tr("Enquiries")} description={m.isAdmin ? "Operator sign-up requests and messages" : tr("Messages from customers")} />
      {rows.length === 0 && <p className="card p-6 text-sm text-ink-500">{tr("No enquiries yet.")}</p>}
      <ul className="space-y-3">
        {rows.map((e) => (
          <li key={e.id} className={`card p-5 ${e.status === "handled" ? "opacity-60" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">{e.name}</span>
              {e.email && <a href={`mailto:${e.email}`} className="text-hibiscus">{e.email}</a>}
              {e.phone && <a href={`tel:${e.phone}`} className="text-hibiscus">{e.phone}</a>}
              {m.isAdmin && <span className="text-ink-500">{e.operator ? `to ${e.operator.name}` : "to BeyondStride"}</span>}
              <span className="text-sm text-ink-500">{formatDateTime(e.created_at)}</span>
              <span className="ml-auto">{e.status === "new" ? <Badge tone="amber">{tr("New")}</Badge> : <Badge>{tr("Handled")}</Badge>}</span>
            </div>
            <p className="whitespace-pre-line text-sm text-ink-700">{e.message}</p>
            {e.status === "new" && <form action={markEnquiryHandledAction.bind(null, e.id)} className="mt-3"><SubmitButton className="btn btn-secondary btn-sm" pendingText="…">{tr("Mark handled")}</SubmitButton></form>}
          </li>
        ))}
      </ul>
    </div>
  );
}
