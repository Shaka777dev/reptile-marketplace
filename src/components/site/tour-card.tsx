import Link from "next/link";
import { IconClock, IconPin } from "@/components/ui/icons";
import type { TourWithImages } from "@/lib/types";
import { formatTHB } from "@/lib/format";
import { StorageImage } from "./tour-image";

/** The whole card is one link. Cards in a row share a height, so prices and actions line up. */
export function TourCard({ tour, operatorSlug, location, priority = false }: { tour: TourWithImages; operatorSlug: string; location?: string | null; priority?: boolean }) {
  return (
    <Link href={`/${operatorSlug}/${tour.slug}`} className="card zoom group flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-ink-500">
      <StorageImage path={tour.images[0]?.storage_path} alt={tour.images[0]?.alt_text || tour.title} priority={priority} sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3]" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="display text-2xl">{tour.title}</h3>
        {(location || tour.duration_text) && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-ink-500">
            {location && <span className="inline-flex items-center gap-1.5"><IconPin className="size-4 shrink-0" />{location}</span>}
            {tour.duration_text && <span className="inline-flex items-center gap-1.5"><IconClock className="size-4 shrink-0" />{tour.duration_text}</span>}
          </div>
        )}
        {tour.summary && <p className="mt-3 line-clamp-2 text-ink-700">{tour.summary}</p>}
        <div className="mt-auto flex items-end justify-between gap-4 pt-6">
          <p className="nums text-[15px] leading-tight text-ink-500">from <span className="block text-2xl font-semibold tracking-[-0.02em] text-ink-950">{formatTHB(tour.price_thb)}</span></p>
          <span className="btn btn-primary group-hover:brightness-90">Check dates</span>
        </div>
      </div>
    </Link>
  );
}
