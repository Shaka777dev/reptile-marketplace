import Link from "next/link";
import type { TourWithImages } from "@/lib/types";
import { formatTHB } from "@/lib/format";
import { StorageImage } from "./tour-image";

export function TourCard({ tour, operatorSlug, priority = false }: { tour: TourWithImages; operatorSlug: string; priority?: boolean }) {
  return (
    <Link href={`/${operatorSlug}/${tour.slug}`} className="group flex flex-col">
      <StorageImage path={tour.images[0]?.storage_path} alt={tour.images[0]?.alt_text || tour.title} priority={priority} className="aspect-[4/3] rounded-2xl" />
      <h3 className="mt-4 text-xl leading-snug tracking-[-0.01em] underline-offset-4 group-hover:underline">{tour.title}</h3>
      {tour.summary && <p className="mt-1 line-clamp-2 text-ink-700">{tour.summary}</p>}
      <p className="mt-3 flex items-baseline justify-between gap-4">
        <span className="nums text-ink-700">from <span className="text-lg font-semibold text-ink-950">{formatTHB(tour.price_thb)}</span></span>
        {tour.duration_text && <span className="text-[15px] text-ink-500">{tour.duration_text}</span>}
      </p>
    </Link>
  );
}
