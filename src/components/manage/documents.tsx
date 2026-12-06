"use client";
import { useState } from "react";
import { addDocumentAction } from "@/app/actions/manage";
import { createClient } from "@/lib/supabase/client";
import { DOC_TYPES } from "./doc-types";

export function DocumentUploader({ operatorId }: { operatorId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_0.8fr_1fr_auto] lg:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const file = fd.get("file");
        if (!(file instanceof File) || file.size === 0) return setMsg("Choose a file.");
        if (file.size > 10 * 1024 * 1024) return setMsg("Max 10 MB.");
        setBusy(true); setMsg(null);
        try {
          const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
          const path = `${operatorId}/${crypto.randomUUID()}.${ext}`;
          const { error } = await createClient().storage.from("operator-docs").upload(path, file, { contentType: file.type });
          if (error) throw error;
          await addDocumentAction({ operatorId, path, docType: String(fd.get("doc_type")), title: String(fd.get("title") || file.name).slice(0, 160), expiresOn: String(fd.get("expires_on") || "") || null });
          form.reset();
          setMsg("Uploaded.");
        } catch (err) { setMsg((err as Error).message); } finally { setBusy(false); }
      }}>
      <div><label className="label">Type</label><select name="doc_type" className="input">{DOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label className="label">Title</label><input name="title" className="input" placeholder="e.g. TAT licence 2026" /></div>
      <div><label className="label">Expires</label><input name="expires_on" type="date" className="input" /></div>
      <div><label className="label">File</label><input name="file" type="file" accept="application/pdf,image/*" className="input py-2 text-xs" /></div>
      <button className="btn btn-secondary" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      {msg && <p className="text-sm text-ink-700 sm:col-span-full">{msg}</p>}
    </form>
  );
}
