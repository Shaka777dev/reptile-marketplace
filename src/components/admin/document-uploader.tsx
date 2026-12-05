"use client";
import { useState } from "react";
import { addDocumentAction } from "@/app/actions/admin";
import { createClient } from "@/lib/supabase/client";
import { DOC_TYPES } from "./doc-types";

export function DocumentUploader({ breederId, animalId }: { breederId: string; animalId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return setMsg("Choose a file.");
    if (file.size > 10 * 1024 * 1024) return setMsg("Max 10 MB.");
    setBusy(true);
    setMsg(null);
    try {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${breederId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from("documents").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      await addDocumentAction({
        breederId, animalId, path,
        docType: String(fd.get("doc_type")),
        title: String(fd.get("title") || file.name).slice(0, 160),
      });
      form.reset();
      setMsg("Uploaded — review it below.");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
      <div>
        <label className="label">Type</label>
        <select name="doc_type" className="input">{DOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div>
        <label className="label">Title</label>
        <input name="title" className="input" placeholder="e.g. Clutch record 2026-A" />
      </div>
      <div>
        <label className="label">File (PDF or image)</label>
        <input name="file" type="file" accept="application/pdf,image/*" className="input py-2 text-xs" />
      </div>
      <button className="btn btn-secondary" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      {msg && <p className="text-sm text-bone-300 sm:col-span-4">{msg}</p>}
    </form>
  );
}
