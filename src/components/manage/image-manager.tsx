"use client";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { addTourImageAction, deleteTourImageAction, makeCoverImageAction } from "@/app/actions/manage";
import { resizeImage } from "@/lib/image-resize";
import { publicStorageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import type { TourImage } from "@/lib/types";
import { translator, type Lang } from "@/lib/i18n";

export function ImageManager({ tourId, operatorId, images, altBase, lang = "en" }: { tourId: string; operatorId: string; images: TourImage[]; altBase: string; lang?: Lang }) {
  const tr = translator(lang);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const supabase = createClient();
    let n = 0;
    for (const file of Array.from(files)) {
      n += 1;
      setBusy(tr("Uploading {n} of {total}…", { n, total: files.length }));
      try {
        if (!file.type.startsWith("image/")) throw new Error(tr("{name} is not an image", { name: file.name }));
        const { blob, width, height } = await resizeImage(file);
        const path = `${operatorId}/${tourId}/${crypto.randomUUID()}.webp`;
        const { error: upErr } = await supabase.storage.from("tour-images").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (upErr) throw upErr;
        await addTourImageAction(tourId, path, width, height, altBase);
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setBusy(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img, i) => (
          <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-100">
            <Image src={publicStorageUrl("tour-images", img.storage_path)!} alt="" fill sizes="200px" className="object-cover" />
            {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold">{tr("COVER")}</span>}
            <div className="absolute inset-x-0 bottom-0 flex gap-1 bg-gradient-to-t from-black/70 p-2 sm:opacity-0 sm:group-hover:opacity-100">
              {i > 0 && <button type="button" className="btn btn-sm bg-paper text-ink-950" onClick={() => startTransition(() => makeCoverImageAction(img.id, tourId))}>{tr("Cover")}</button>}
              <button type="button" className="btn btn-sm bg-red-600 text-white" onClick={() => { if (confirm(tr("Delete this photo?"))) startTransition(() => deleteTourImageAction(img.id, tourId)); }}>{tr("Delete")}</button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => inputRef.current?.click()} disabled={!!busy}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink-300 text-sm text-ink-500 hover:border-ink-500">
          <span className="text-2xl">+</span>{busy ?? tr("Add photos")}
        </button>
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <p className="hint">{tr("Photos are resized automatically. The first photo is the cover. Landscape photos look best.")}</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
