import Link from "next/link";
import type { TourWithImages } from "@/lib/types";
import { formatTHB } from "@/lib/format";
import { IconClock } from "@/components/ui/icons";
import { StorageImage } from "./tour-image";

export function TourCard({ tour, operatorSlug, priority = false }: { tour: TourWithImages; operatorSlug: string; priority?: boolean }) {
  return (
    <Link href={`/${operatorSlug}/${tour.slug}`} className="group card overflow-hidden transition hover:border-ink-950">
      <StorageImage path={tour.images[0]?.storage_path} alt={tour.images[0]?.alt_text || tour.title} priority={priority} about={`${tour.category ?? ""} ${tour.title}`}
        className="aspect-[4/3] transition duration-500 group-hover:scale-[1.02]" />
      <div className="space-y-2 p-5">
        {tour.category && <p className="eyebrow">{tour.category}</p>}
        <h3 className="text-2xl leading-snug">{tour.title}</h3>
        {tour.summary && <p className="line-clamp-2 text-sm text-ink-500">{tour.summary}</p>}
        <div className="flex items-end justify-between pt-2">
          {tour.duration_text ? <span className="inline-flex items-center gap-1.5 text-xs text-ink-500"><IconClock className="size-4" /> {tour.duration_text}</span> : <span />}
          <span className="text-right">
            <span className="block text-[11px] text-ink-500">from</span>
            <span className="font-display text-2xl font-semibold text-ink-950">{formatTHB(tour.price_thb)}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
