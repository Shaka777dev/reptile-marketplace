"use client";
import { useState } from "react";
import { setBreederLogoAction } from "@/app/actions/admin";
import { resizeImage } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";

export function LogoUploader({ breederId }: { breederId: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <label className="btn btn-secondary btn-sm cursor-pointer">
      {busy ? "Uploading…" : "Change photo / logo"}
      <input type="file" accept="image/*" className="hidden" disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true); setErr(null);
          try {
            const { blob } = await resizeImage(file, 600, 0.88);
            const path = `${breederId}/logo-${crypto.randomUUID()}.webp`;
            const { error } = await createClient().storage.from("breeder-media").upload(path, blob, { contentType: "image/webp" });
            if (error) throw error;
            await setBreederLogoAction(breederId, path);
          } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
        }} />
      {err && <span className="text-danger">{err}</span>}
    </label>
  );
}
