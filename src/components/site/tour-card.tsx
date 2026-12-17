import Link from "next/link";
import type { TourWithImages } from "@/lib/types";
import { formatTHB } from "@/lib/format";
import { IconClock } from "@/components/ui/icons";
import { StorageImage } from "./tour-image";

export function TourCard({ tour, operatorSlug, priority = false }: { tour: TourWithImages; operatorSlug: string; priority?: boolean }) {
  return (
    <Link href={`/${operatorSlug}/${tour.slug}`} className="group card flex flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0_var(--brand)]">
      <div className="relative">
        <StorageImage path={tour.images[0]?.storage_path} alt={tour.images[0]?.alt_text || tour.title} priority={priority}
          className="aspect-[4/3] transition duration-500 group-hover:scale-[1.02]" />
        {tour.category && (
          <span className="absolute left-3 top-3 rotate-[-3deg] rounded-md bg-paper px-2.5 py-0.5 font-hand text-sm font-semibold text-ink-950 shadow-sm">{tour.category}</span>
        )}
        <span className="absolute -bottom-4 right-4 rounded-xl border-2 border-ink-950 bg-turmeric-500 px-3 py-1.5 text-right leading-tight text-ink-950 shadow-[2px_2px_0_var(--ink)]">
          <span className="block text-[10px] font-semibold">from</span>
          <span className="font-display text-lg">{formatTHB(tour.price_thb)}</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5 pt-6">
        <h3 className="text-xl leading-snug group-hover:text-brand">{tour.title}</h3>
        {tour.summary && <p className="line-clamp-2 text-sm leading-relaxed text-ink-700">{tour.summary}</p>}
        {tour.duration_text && <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-medium text-ink-500"><IconClock className="size-4" /> {tour.duration_text}</span>}
      </div>
    </Link>
  );
}
