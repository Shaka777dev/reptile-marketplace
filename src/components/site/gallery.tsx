"use client";
import Image from "next/image";
import { useState } from "react";

type Img = { id: string; url: string; alt: string };

export function Gallery({ images }: { images: Img[] }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) return null; // the page shows a plain panel instead
  const current = images[Math.min(active, images.length - 1)];
  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] md:aspect-[16/10] overflow-hidden rounded-md bg-ink-100">
        <Image key={current.id} src={current.url} alt={current.alt} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="appear object-cover" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === active}
              className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 ${i === active ? "border-brand" : "border-transparent opacity-80 hover:opacity-100"}`}
            >
              <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
