import { markEnquiryHandledAction } from "@/app/actions/admin";
import { PageHeader } from "@/components/admin/stat";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Row = { id: string; name: string; phone: string | null; email: string | null; message: string; status: "new" | "handled"; created_at: string };

export default async function EnquiriesPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("enquiries").select("*").order("status").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Row[];
  return (
    <div className="max-w-4xl">
      <PageHeader title="Enquiries" description="Messages from the contact form" />
      {rows.length === 0 && <p className="card p-6 text-sm text-bone-500">No enquiries yet.</p>}
      <ul className="space-y-3">
        {rows.map((e) => (
          <li key={e.id} className={`card p-5 ${e.status === "handled" ? "opacity-60" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <span className="font-medium">{e.name}</span>
              {e.phone && <a href={`tel:${e.phone}`} className="text-sm text-forest-300">{e.phone}</a>}
              {e.email && <a href={`mailto:${e.email}`} className="text-sm text-forest-300">{e.email}</a>}
              <span className="text-xs text-bone-500">{formatDateTime(e.created_at)}</span>
              <span className="ml-auto">{e.status === "new" ? <Badge tone="amber">New</Badge> : <Badge>Handled</Badge>}</span>
            </div>
            <p className="whitespace-pre-line text-sm text-bone-300">{e.message}</p>
            {e.status === "new" && (
              <form action={markEnquiryHandledAction.bind(null, e.id)} className="mt-3">
                <SubmitButton className="btn btn-secondary btn-sm" pendingText="…">Mark handled</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
