import type { Metadata } from "next";
import Link from "next/link";
import { AnimalCard } from "@/components/site/animal-card";
import { getFilterOptions, searchAnimals, type MarketplaceFilters } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Browse captive-bred reptiles available from verified breeders in Thailand.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

function pick(sp: Record<string, string | string[] | undefined>, key: keyof MarketplaceFilters) {
  const v = sp[key];
  return (Array.isArray(v) ? v[0] : v)?.slice(0, 100) || undefined;
}

export default async function MarketplacePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const filters: MarketplaceFilters = {
    q: pick(sp, "q"),
    species: pick(sp, "species"),
    category: pick(sp, "category"),
    breeder: pick(sp, "breeder"),
    sex: pick(sp, "sex"),
    min: pick(sp, "min"),
    max: pick(sp, "max"),
    sort: pick(sp, "sort"),
    show: pick(sp, "show"),
  };
  const [animals, options] = await Promise.all([searchAnimals(filters), getFilterOptions()]);
  const active = Object.entries(filters).some(([k, v]) => v && k !== "sort");

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mb-10 space-y-3">
        <p className="eyebrow">Marketplace</p>
        <h1 className="text-4xl sm:text-5xl">Available reptiles</h1>
        <p className="max-w-2xl text-bone-300">
          Every animal below is captive bred and listed by a reviewed breeder. Prices are in Thai baht.
        </p>
      </div>

      {/* Category chips — only categories that actually have animals */}
      {options.categories.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link href="/marketplace" className={`btn btn-sm ${!filters.category ? "btn-primary" : "btn-secondary"}`}>All</Link>
          {options.categories.map((c) => (
            <Link key={c.slug} href={`/marketplace?category=${c.slug}`}
              className={`btn btn-sm ${filters.category === c.slug ? "btn-primary" : "btn-secondary"}`}>
              {c.name} <span className="opacity-60">{c.listing_count}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        {/* Filters: plain GET form, works on any phone without JavaScript */}
        <aside>
          <details className="card group lg:open:block" open>
            <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold lg:cursor-default [&::-webkit-details-marker]:hidden">
              Search & filter
              <span className="text-bone-500 lg:hidden group-open:rotate-180 transition">▾</span>
            </summary>
            <form method="get" className="space-y-4 px-5 pb-5">
              {filters.category && <input type="hidden" name="category" value={filters.category} />}
              <div>
                <label className="label" htmlFor="q">Search</label>
                <input className="input" id="q" name="q" defaultValue={filters.q} placeholder="Species, morph or name" />
              </div>
              <div>
                <label className="label" htmlFor="species">Species</label>
                <select className="input" id="species" name="species" defaultValue={filters.species ?? ""}>
                  <option value="">All species</option>
                  {options.species.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="sex">Sex</label>
                <select className="input" id="sex" name="sex" defaultValue={filters.sex ?? ""}>
                  <option value="">Any</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="unknown">Unsexed</option>
                </select>
              </div>
              <div>
                <span className="label">Price (฿)</span>
                <div className="flex items-center gap-2">
                  <input className="input" name="min" inputMode="numeric" placeholder="Min" defaultValue={filters.min} aria-label="Minimum price" />
                  <span className="text-bone-500">–</span>
                  <input className="input" name="max" inputMode="numeric" placeholder="Max" defaultValue={filters.max} aria-label="Maximum price" />
                </div>
              </div>
              {options.breeders.length > 1 && (
                <div>
                  <label className="label" htmlFor="breeder">Breeder</label>
                  <select className="input" id="breeder" name="breeder" defaultValue={filters.breeder ?? ""}>
                    <option value="">All breeders</option>
                    {options.breeders.map((b) => <option key={b.slug} value={b.slug}>{b.display_name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="label" htmlFor="sort">Sort by</label>
                <select className="input" id="sort" name="sort" defaultValue={filters.sort ?? "newest"}>
                  <option value="newest">Newest listings</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-bone-300">
                <input type="checkbox" className="checkbox" name="show" value="all" defaultChecked={filters.show === "all"} />
                Include reserved & sold
              </label>
              <div className="flex gap-2 pt-1">
                <button className="btn btn-primary flex-1" type="submit">Apply</button>
                {active && <Link href="/marketplace" className="btn btn-ghost">Clear</Link>}
              </div>
            </form>
          </details>
        </aside>

        <section aria-live="polite">
          <p className="mb-4 text-sm text-bone-500">
            {animals.length} {animals.length === 1 ? "animal" : "animals"}{active ? " match your filters" : ""}
          </p>
          {animals.length === 0 ? (
            <div className="card p-10 text-center">
              <h2 className="mb-2 text-2xl">No animals match right now</h2>
              <p className="mb-6 text-bone-500">New animals are listed regularly. Try widening your filters, or ask us what&apos;s coming up.</p>
              <div className="flex justify-center gap-3">
                <Link href="/marketplace" className="btn btn-secondary">Clear filters</Link>
                <Link href="/contact" className="btn btn-primary">Ask about upcoming animals</Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {animals.map((a, i) => <AnimalCard key={a.id} animal={a} priority={i < 3} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
