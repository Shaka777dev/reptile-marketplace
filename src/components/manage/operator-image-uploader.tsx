"use client";
import { useState } from "react";
import { setOperatorImageAction } from "@/app/actions/manage";
import { resizeImage } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import { translator, type Lang } from "@/lib/i18n";

export function OperatorImageUploader({ operatorId, field, label, lang = "en" }: { operatorId: string; field: "logo_path" | "cover_path"; label: string; lang?: Lang }) {
  const tr = translator(lang);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <label className="btn btn-secondary btn-sm cursor-pointer">
      {busy ? tr("Uploading…") : label}
      <input type="file" accept="image/*" className="hidden" disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true); setErr(null);
          try {
            const { blob } = await resizeImage(file, field === "logo_path" ? 600 : 2400, 0.86);
            const path = `${operatorId}/${field === "logo_path" ? "logo" : "cover"}-${crypto.randomUUID()}.webp`;
            const { error } = await createClient().storage.from("operator-media").upload(path, blob, { contentType: "image/webp" });
            if (error) throw error;
            await setOperatorImageAction(operatorId, field, path);
          } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
        }} />
      {err && <span className="text-red-600">{err}</span>}
    </label>
  );
}
