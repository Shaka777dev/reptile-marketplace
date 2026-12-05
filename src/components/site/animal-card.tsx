import Link from "next/link";
import type { AnimalWithRelations } from "@/lib/types";
import { ageFromHatch, animalTitle, formatTHB, sexLabel } from "@/lib/format";
import { AnimalStatusBadge, Badge } from "@/components/ui/badge";
import { AnimalImage } from "./animal-image";

export function AnimalCard({ animal, priority = false }: { animal: AnimalWithRelations; priority?: boolean }) {
  const title = animalTitle(animal);
  const cover = animal.images[0];
  const inactive = animal.status !== "available";
  return (
    <Link
      href={`/animals/${animal.reference_code}`}
      className="group card overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-forest-500/40 hover:shadow-2xl hover:shadow-black/40"
    >
      <div className="relative">
        <AnimalImage
          path={cover?.storage_path}
          alt={cover?.alt_text || `${animal.species.common_name} ${title}`}
          priority={priority}
          className={`aspect-[4/3] transition duration-500 group-hover:scale-[1.02] ${inactive ? "opacity-60 grayscale-[40%]" : ""}`}
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {inactive && <AnimalStatusBadge status={animal.status} />}
          {animal.is_demo && <Badge tone="amber">Demo</Badge>}
        </div>
      </div>
      <div className="space-y-2 p-5">
        <p className="text-xs uppercase tracking-wider text-forest-400">{animal.species.common_name}</p>
        <h3 className="text-lg leading-snug">
          {title}
          {animal.morph && <span className="text-bone-500"> · {animal.morph}</span>}
        </h3>
        <p className="text-xs italic text-bone-500">{animal.species.scientific_name}</p>
        <div className="flex items-end justify-between pt-2">
          <div className="text-xs text-bone-500">
            {sexLabel[animal.sex]} · {ageFromHatch(animal.hatch_date, animal.estimated_age)}
          </div>
          <div className="font-display text-xl font-semibold text-bone-50">{formatTHB(animal.price_thb)}</div>
        </div>
      </div>
    </Link>
  );
}
