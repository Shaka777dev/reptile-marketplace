"use client";
import Image from "next/image";
import { useState } from "react";
import { AnimalImage } from "./animal-image";

type Img = { id: string; url: string; alt: string };

export function Gallery({ images, fallbackAlt }: { images: Img[]; fallbackAlt: string }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) return <AnimalImage path={null} alt={fallbackAlt} className="aspect-[4/3] rounded-2xl" />;
  const current = images[Math.min(active, images.length - 1)];
  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink-800">
        <Image key={current.id} src={current.url} alt={current.alt} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover reveal" />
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
              className={`relative size-20 shrink-0 overflow-hidden rounded-xl ring-2 transition ${i === active ? "ring-forest-400" : "ring-transparent opacity-70 hover:opacity-100"}`}
            >
              <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
