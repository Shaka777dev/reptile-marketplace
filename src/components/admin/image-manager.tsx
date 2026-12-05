"use client";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { addAnimalImageAction, deleteAnimalImageAction, makeCoverImageAction } from "@/app/actions/admin";
import { resizeImage } from "@/lib/image-resize";
import { publicStorageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import type { AnimalImage } from "@/lib/types";

export function ImageManager({ animalId, breederId, images, altBase }: {
  animalId: string; breederId: string; images: AnimalImage[]; altBase: string;
}) {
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
      setBusy(`Uploading ${n} of ${files.length}…`);
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image`);
        const { blob, width, height } = await resizeImage(file);
        const path = `${breederId}/${animalId}/${crypto.randomUUID()}.webp`;
        const { error: upErr } = await supabase.storage.from("animal-images").upload(path, blob, {
          contentType: "image/webp", cacheControl: "31536000", upsert: false,
        });
        if (upErr) throw upErr;
        await addAnimalImageAction(animalId, path, width, height, altBase);
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setBusy(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img, i) => (
          <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-800">
            <Image src={publicStorageUrl("animal-images", img.storage_path)!} alt="" fill sizes="200px" className="object-cover" />
            {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-forest-500 px-2 py-0.5 text-[10px] font-semibold text-ink-950">COVER</span>}
            <div className="absolute inset-x-0 bottom-0 flex gap-1 bg-gradient-to-t from-black/80 p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
              {i > 0 && (
                <button type="button" className="btn btn-sm bg-bone-50 text-ink-950" onClick={() => startTransition(() => makeCoverImageAction(img.id, animalId))}>
                  Cover
                </button>
              )}
              <button type="button" className="btn btn-sm bg-danger text-white"
                onClick={() => { if (confirm("Delete this photo?")) startTransition(() => deleteAnimalImageAction(img.id, animalId)); }}>
                Delete
              </button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => inputRef.current?.click()} disabled={!!busy}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-bone-100/15 text-sm text-bone-500 transition hover:border-forest-400 hover:text-forest-300">
          <span className="text-2xl">+</span>{busy ?? "Add photos"}
        </button>
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <p className="hint">Photos are resized and converted to WebP automatically. The first photo is the cover.</p>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
