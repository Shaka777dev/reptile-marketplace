import { saveAnimalAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ui/action-form";
import { documentStatusLabel, eligibilityLabel } from "@/lib/format";
import type { Animal, Breeder, Category, Species } from "@/lib/types";

type Opt = { breeders: Pick<Breeder, "id" | "display_name" | "status">[]; species: (Species & { category: Pick<Category, "name"> | null })[] };

export function AnimalForm({ animal, options }: { animal?: Animal; options: Opt }) {
  const a = animal;
  const locked = a && ["reserved", "sold"].includes(a.status);
  return (
    <ActionForm action={saveAnimalAction.bind(null, a?.id ?? null)} submitLabel={a ? "Save listing" : "Create listing"} className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="breeder_id">Breeder</label>
          <select className="input" id="breeder_id" name="breeder_id" defaultValue={a?.breeder_id ?? options.breeders[0]?.id} required>
            {options.breeders.map((b) => <option key={b.id} value={b.id}>{b.display_name}{b.status !== "active" ? ` (${b.status})` : ""}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="species_id">Species</label>
          <select className="input" id="species_id" name="species_id" defaultValue={a?.species_id ?? ""} required>
            <option value="" disabled>Choose species…</option>
            {options.species.map((s) => (
              <option key={s.id} value={s.id}>
                {s.common_name} ({s.scientific_name}) — {s.category?.name} · {eligibilityLabel[s.eligibility]}
              </option>
            ))}
          </select>
          <p className="hint">Only species marked &quot;Eligible for sale&quot; in Catalogue can go live.</p>
        </div>
        <div>
          <label className="label" htmlFor="name">Animal name or ID</label>
          <input className="input" id="name" name="name" defaultValue={a?.name ?? ""} placeholder="e.g. Ember, or clutch ID" />
          {a && <p className="hint">Reference: <span className="font-mono">{a.reference_code}</span></p>}
        </div>
        <div>
          <label className="label" htmlFor="morph">Morph / colour</label>
          <input className="input" id="morph" name="morph" defaultValue={a?.morph ?? ""} placeholder="Normal" />
        </div>
        <div>
          <label className="label" htmlFor="sex">Sex</label>
          <select className="input" id="sex" name="sex" defaultValue={a?.sex ?? "unknown"}>
            <option value="male">Male</option><option value="female">Female</option><option value="unknown">Unsexed</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="price_thb">Price (THB)</label>
          <input className="input" id="price_thb" name="price_thb" type="number" min="1" step="1" inputMode="numeric" defaultValue={a?.price_thb ?? ""} required />
        </div>
        <div>
          <label className="label" htmlFor="hatch_date">Hatch date</label>
          <input className="input" id="hatch_date" name="hatch_date" type="date" defaultValue={a?.hatch_date ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="estimated_age">Estimated age <span className="text-bone-500">(if no hatch date)</span></label>
          <input className="input" id="estimated_age" name="estimated_age" defaultValue={a?.estimated_age ?? ""} placeholder="e.g. 2 years" />
        </div>
        <div>
          <label className="label" htmlFor="origin_country">Country of origin</label>
          <input className="input" id="origin_country" name="origin_country" defaultValue={a?.origin_country ?? ""} />
          <label className="mt-2 flex items-center gap-2 text-sm text-bone-300">
            <input type="checkbox" className="checkbox" name="origin_verified" defaultChecked={a?.origin_verified ?? false} />
            Origin verified (shown publicly only when ticked)
          </label>
        </div>
        <div className="space-y-2 pt-7">
          <label className="flex items-center gap-2 text-sm text-bone-300">
            <input type="checkbox" className="checkbox" name="captive_bred" defaultChecked={a?.captive_bred ?? true} /> Captive bred
          </label>
          <label className="flex items-center gap-2 text-sm text-bone-300">
            <input type="checkbox" className="checkbox" name="is_featured" defaultChecked={a?.is_featured ?? false} /> Featured on homepage
          </label>
          <label className="flex items-center gap-2 text-sm text-bone-300">
            <input type="checkbox" className="checkbox" name="show_after_sale" defaultChecked={a?.show_after_sale ?? true} /> Keep visible as history after sale
          </label>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="description">Description</label>
        <textarea className="input min-h-36" id="description" name="description" defaultValue={a?.description ?? ""}
          placeholder="Temperament, feeding (e.g. frozen-thawed weekly), lineage, handling…" />
      </div>

      <div className="grid gap-5 rounded-2xl border border-bone-100/8 p-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="documentation_status">Documentation status</label>
          <select className="input" id="documentation_status" name="documentation_status" defaultValue={a?.documentation_status ?? "not_submitted"}>
            {Object.entries(documentStatusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <p className="hint">Set to Verified only after checking the documents below.</p>
        </div>
        <div>
          <label className="label" htmlFor="status">Listing status</label>
          {locked ? (
            <>
              <input type="hidden" name="status" value={a!.status} />
              <p className="input capitalize text-bone-500">{a!.status} (managed by order)</p>
            </>
          ) : (
            <select className="input" id="status" name="status" defaultValue={a?.status ?? "pending_approval"} disabled={!a}>
              <option value="pending_approval">Pending approval</option>
              <option value="available">Available (approve & publish)</option>
              <option value="unavailable">Unavailable (hidden)</option>
            </select>
          )}
          {!a && <><input type="hidden" name="status" value="pending_approval" /><p className="hint">New listings start as pending.</p></>}
        </div>
      </div>
    </ActionForm>
  );
}
