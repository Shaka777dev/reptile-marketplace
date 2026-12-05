import { saveCategoryAction, saveSpeciesAction } from "@/app/actions/admin";
import { PageHeader } from "@/components/admin/stat";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { eligibilityLabel, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Category, Species } from "@/lib/types";

const eligTone = { eligible: "green", under_review: "amber", restricted: "amber", prohibited: "red" } as const;

function CategoryFields({ c }: { c?: Category }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px_auto] sm:items-end">
      <div><label className="label">Name</label><input className="input" name="name" defaultValue={c?.name} required /></div>
      <div><label className="label">Slug</label><input className="input" name="slug" defaultValue={c?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></div>
      <div><label className="label">Order</label><input className="input" name="sort_order" type="number" defaultValue={c?.sort_order ?? 100} /></div>
      <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" className="checkbox" name="is_active" defaultChecked={c?.is_active ?? false} /> Active</label>
      <div className="sm:col-span-4"><input className="input" name="description" defaultValue={c?.description ?? ""} placeholder="Description" /></div>
    </div>
  );
}

function SpeciesFields({ s, categories }: { s?: Species; categories: Category[] }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <div><label className="label">Common name</label><input className="input" name="common_name" defaultValue={s?.common_name} required /></div>
        <div><label className="label">Scientific name</label><input className="input italic" name="scientific_name" defaultValue={s?.scientific_name} required /></div>
        <div><label className="label">Slug</label><input className="input" name="slug" defaultValue={s?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></div>
        <div>
          <label className="label">Category</label>
          <select className="input" name="category_id" defaultValue={s?.category_id ?? categories[0]?.id}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label">Legal eligibility</label>
          <select className="input" name="eligibility" defaultValue={s?.eligibility ?? "under_review"}>
            {Object.entries(eligibilityLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">CITES appendix</label>
          <select className="input" name="cites_appendix" defaultValue={s?.cites_appendix ?? ""}>
            <option value="">—</option><option value="I">I</option><option value="II">II</option><option value="III">III</option><option value="none">Not listed</option><option value="unknown">Unknown</option>
          </select>
        </div>
        <label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" className="checkbox" name="requires_permit" defaultChecked={s?.requires_permit ?? true} /> Permit required</label>
        <label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" className="checkbox" name="is_active" defaultChecked={s?.is_active ?? true} /> Active</label>
      </div>
      <div>
        <label className="label">Eligibility notes (legal basis, permits checked, sources)</label>
        <textarea className="input min-h-20" name="eligibility_notes" defaultValue={s?.eligibility_notes ?? ""} />
      </div>
      <div>
        <label className="label">Public description</label>
        <input className="input" name="description" defaultValue={s?.description ?? ""} />
      </div>
    </div>
  );
}

export default async function CataloguePage() {
  const supabase = await createClient();
  const [{ data: cats }, { data: species }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("species").select("*").order("common_name"),
  ]);
  const categories = (cats ?? []) as Category[];
  const allSpecies = (species ?? []) as Species[];

  return (
    <div className="max-w-5xl space-y-10">
      <PageHeader title="Catalogue" description="Categories, species and the legal eligibility gate." />

      <div className="rounded-2xl border border-amber-glow/30 bg-amber-glow/5 p-5 text-sm leading-relaxed text-bone-300">
        <strong className="text-amber-glow">Species eligibility controls what can be sold.</strong> No listing can go live unless its
        species is marked <em>Eligible for sale</em>. Before approving a species, check its status under Thai law (Wildlife
        Preservation and Protection Act B.E. 2562 and DNP guidance) and CITES, and record what you checked in the notes.
        Changing a species away from Eligible takes all of its live listings down immediately.
      </div>

      <section>
        <h2 className="mb-4 text-xl">Species</h2>
        <div className="space-y-3">
          {categories.map((c) => {
            const list = allSpecies.filter((s) => s.category_id === c.id);
            if (!list.length) return null;
            return (
              <div key={c.id} className="space-y-3">
                <h3 className="pt-2 font-sans text-sm uppercase tracking-wider text-bone-500">{c.name}</h3>
                {list.map((s) => (
                  <details key={s.id} className="card group">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                      <span className="font-medium">{s.common_name}</span>
                      <span className="text-sm italic text-bone-500">{s.scientific_name}</span>
                      <Badge tone={eligTone[s.eligibility]}>{eligibilityLabel[s.eligibility]}</Badge>
                      {!s.is_active && <Badge>Inactive</Badge>}
                      {s.eligibility_reviewed_at && <span className="text-xs text-bone-500">reviewed {formatDate(s.eligibility_reviewed_at)}</span>}
                      <span className="ml-auto text-bone-500 transition group-open:rotate-180">▾</span>
                    </summary>
                    <div className="border-t border-bone-100/8 p-4">
                      <ActionForm action={saveSpeciesAction.bind(null, s.id)} submitLabel="Save species" className="space-y-4">
                        <SpeciesFields s={s} categories={categories} />
                      </ActionForm>
                    </div>
                  </details>
                ))}
              </div>
            );
          })}
        </div>
        <details className="card mt-4">
          <summary className="cursor-pointer p-4 font-medium text-forest-300 [&::-webkit-details-marker]:hidden">+ Add species</summary>
          <div className="border-t border-bone-100/8 p-4">
            <ActionForm action={saveSpeciesAction.bind(null, null)} submitLabel="Add species" className="space-y-4">
              <SpeciesFields categories={categories} />
            </ActionForm>
          </div>
        </details>
      </section>

      <section>
        <h2 className="mb-2 text-xl">Categories</h2>
        <p className="mb-4 text-sm text-bone-500">Active categories only appear on the storefront once they contain available animals.</p>
        <div className="space-y-3">
          {categories.map((c) => (
            <div key={c.id} className="card p-4">
              <ActionForm action={saveCategoryAction.bind(null, c.id)} submitLabel="Save" submitClassName="btn btn-secondary btn-sm" className="space-y-3">
                <CategoryFields c={c} />
              </ActionForm>
            </div>
          ))}
          <details className="card">
            <summary className="cursor-pointer p-4 font-medium text-forest-300 [&::-webkit-details-marker]:hidden">+ Add category</summary>
            <div className="border-t border-bone-100/8 p-4">
              <ActionForm action={saveCategoryAction.bind(null, null)} submitLabel="Add category" className="space-y-3">
                <CategoryFields />
              </ActionForm>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
