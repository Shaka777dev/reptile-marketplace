import "server-only";
import { createClient } from "./supabase/server";
import type { AnimalWithRelations, Breeder } from "./types";

/** Columns + relations for storefront animal cards and pages. RLS ensures only
 *  approved, visible listings from active breeders are returned to the public. */
export const ANIMAL_SELECT = `
  *,
  species:species_id ( id, common_name, scientific_name, slug, category:category_id ( id, name, slug ) ),
  breeder:breeder_id ( id, slug, display_name, location, verification_status, logo_path, whatsapp, contact_phone, line_id ),
  images:animal_images ( id, animal_id, storage_path, alt_text, width, height, sort_order )
`;

function sortImages(a: AnimalWithRelations) {
  a.images = [...(a.images ?? [])].sort((x, y) => x.sort_order - y.sort_order);
  return a;
}

const PUBLIC_STATUSES = ["available", "reserved", "sold"] as const;

export async function getFeaturedAnimals(limit = 6) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("animals")
    .select(ANIMAL_SELECT)
    .eq("status", "available")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as AnimalWithRelations[]).map(sortImages);
}

export interface MarketplaceFilters {
  q?: string;
  species?: string;
  category?: string;
  breeder?: string;
  sex?: string;
  min?: string;
  max?: string;
  sort?: string;
  show?: string; // "all" includes reserved/sold history
}

export async function searchAnimals(f: MarketplaceFilters) {
  const supabase = await createClient();

  // Resolve species ids from a free-text search, a species slug or a category.
  let speciesIds: string[] | null = null;
  if (f.q || f.species || f.category) {
    let sq = supabase.from("species").select("id, category:category_id!inner(slug)");
    if (f.species) sq = sq.eq("slug", f.species);
    if (f.category) sq = sq.eq("category.slug", f.category);
    if (f.q) {
      const term = f.q.replace(/[%,()]/g, " ").trim();
      sq = sq.or(`common_name.ilike.%${term}%,scientific_name.ilike.%${term}%`);
    }
    const { data } = await sq;
    speciesIds = (data ?? []).map((s: { id: string }) => s.id);
  }

  let query = supabase.from("animals").select(ANIMAL_SELECT);

  if (f.show === "all") query = query.in("status", PUBLIC_STATUSES as unknown as string[]);
  else query = query.eq("status", "available");

  if (speciesIds && f.q) {
    // Text search also matches morph / name on the animal itself.
    const term = f.q.replace(/[%,()]/g, " ").trim();
    const ors = [`morph.ilike.%${term}%`, `name.ilike.%${term}%`];
    if (speciesIds.length) ors.push(`species_id.in.(${speciesIds.join(",")})`);
    query = query.or(ors.join(","));
  } else if (speciesIds) {
    query = query.in("species_id", speciesIds.length ? speciesIds : ["00000000-0000-0000-0000-000000000000"]);
  }

  if (f.breeder) {
    const { data: b } = await supabase.from("breeders").select("id").eq("slug", f.breeder).maybeSingle();
    query = query.eq("breeder_id", b?.id ?? "00000000-0000-0000-0000-000000000000");
  }
  if (f.sex && ["male", "female", "unknown"].includes(f.sex)) query = query.eq("sex", f.sex);
  const min = Number(f.min);
  const max = Number(f.max);
  if (f.min && Number.isFinite(min)) query = query.gte("price_thb", min);
  if (f.max && Number.isFinite(max)) query = query.lte("price_thb", max);

  switch (f.sort) {
    case "price_asc":
      query = query.order("price_thb", { ascending: true });
      break;
    case "price_desc":
      query = query.order("price_thb", { ascending: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data, error } = await query.limit(120);
  if (error) console.error("searchAnimals", error);
  return ((data ?? []) as AnimalWithRelations[]).map(sortImages);
}

export async function getAnimalByReference(reference: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("animals")
    .select(ANIMAL_SELECT)
    .eq("reference_code", reference.toUpperCase())
    .in("status", PUBLIC_STATUSES as unknown as string[])
    .maybeSingle();
  return data ? sortImages(data as AnimalWithRelations) : null;
}

/** Filter options built only from what is actually listed — no empty categories. */
export async function getFilterOptions() {
  const supabase = await createClient();
  const [{ data: cats }, { data: listed }, { data: breeders }] = await Promise.all([
    supabase.rpc("categories_with_listings"),
    supabase.from("animals").select("species:species_id(slug, common_name)").eq("status", "available"),
    supabase.from("breeders").select("slug, display_name").eq("status", "active").order("display_name"),
  ]);
  const speciesMap = new Map<string, string>();
  for (const row of (listed ?? []) as unknown as { species: { slug: string; common_name: string } | null }[]) {
    if (row.species) speciesMap.set(row.species.slug, row.species.common_name);
  }
  return {
    categories: (cats ?? []) as { id: string; slug: string; name: string; listing_count: number }[],
    species: [...speciesMap.entries()].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name)),
    breeders: (breeders ?? []) as Pick<Breeder, "slug" | "display_name">[],
  };
}

export async function getActiveBreeders() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("breeders")
    .select("*")
    .eq("status", "active")
    .order("is_featured", { ascending: false })
    .order("display_name");
  return (data ?? []) as Breeder[];
}

export async function getBreederBySlug(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("breeders").select("*").eq("slug", slug).eq("status", "active").maybeSingle();
  return (data as Breeder | null) ?? null;
}

export async function getFeaturedBreeder() {
  const breeders = await getActiveBreeders();
  return breeders[0] ?? null;
}

export async function getBreederAnimals(breederId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("animals")
    .select(ANIMAL_SELECT)
    .eq("breeder_id", breederId)
    .in("status", ["available", "reserved"])
    .order("created_at", { ascending: false });
  return ((data ?? []) as AnimalWithRelations[]).map(sortImages);
}
