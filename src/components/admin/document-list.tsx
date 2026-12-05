import { reviewDocumentAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { documentStatusLabel, formatDate } from "@/lib/format";
import type { DocumentStatus } from "@/lib/types";
import { DocumentLink } from "./document-link";
import { DOC_TYPES } from "./doc-types";

export interface DocRow {
  id: string; doc_type: string; title: string; storage_path: string; status: DocumentStatus;
  reviewer_notes: string | null; created_at: string;
}

const tone = { verified: "green", rejected: "red", submitted: "amber", not_submitted: "grey" } as const;

export function DocumentList({ docs }: { docs: DocRow[] }) {
  if (!docs.length) return <p className="text-sm text-bone-500">No documents uploaded yet.</p>;
  const typeLabel = Object.fromEntries(DOC_TYPES);
  return (
    <ul className="divide-y divide-bone-100/6">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="space-y-1">
            <p className="font-medium">{d.title} <DocumentLink path={d.storage_path} /></p>
            <p className="text-xs text-bone-500">{typeLabel[d.doc_type] ?? d.doc_type} · uploaded {formatDate(d.created_at)}</p>
            {d.reviewer_notes && <p className="text-xs text-bone-300">Note: {d.reviewer_notes}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={tone[d.status]}>{documentStatusLabel[d.status]}</Badge>
            {d.status === "submitted" && (
              <form className="flex items-center gap-2">
                <input name="reviewer_notes" className="input h-8 w-40 py-1 text-xs" placeholder="Review note" />
                <button formAction={reviewDocumentAction.bind(null, d.id, "verified")} className="btn btn-primary btn-sm">Verify</button>
                <button formAction={reviewDocumentAction.bind(null, d.id, "rejected")} className="btn btn-danger btn-sm">Reject</button>
              </form>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
