import { saveTourAction } from "@/app/actions/manage";
import { ActionForm } from "@/components/ui/action-form";
import { weekdayShort } from "@/lib/format";
import { translator, type Lang } from "@/lib/i18n";
import type { Tour } from "@/lib/types";

export function TourForm({ tour, operators, fixedOperatorId, lang = "en" }: { tour?: Tour; operators: { id: string; name: string }[]; fixedOperatorId?: string | null; lang?: Lang }) {
  const t = tour;
  const tr = translator(lang);
  const days = t?.operating_days ?? [0, 1, 2, 3, 4, 5, 6];
  const txt = (name: keyof Tour, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} defaultValue={(t?.[name] as string | number | null) ?? ""} {...props} />
    </div>
  );
  const area = (name: keyof Tour, label: string, hint?: string, placeholder?: string) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea className="input min-h-24" id={name} name={name} defaultValue={(t?.[name] as string | null) ?? ""} placeholder={placeholder} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
  return (
    <ActionForm action={saveTourAction.bind(null, t?.id ?? null)} submitLabel={t ? tr("Save tour") : tr("Create tour")} className="space-y-8">
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-xl font-semibold text-ink-950">{tr("Basics")}</legend>
        {fixedOperatorId ? <input type="hidden" name="operator_id" value={fixedOperatorId} /> : (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="operator_id">{tr("Operator")}</label>
            <select className="input" id="operator_id" name="operator_id" defaultValue={t?.operator_id ?? operators[0]?.id}>{operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          </div>
        )}
        {txt("title", tr("Tour name"), { required: true, placeholder: "Phi Phi two-dive day trip" })}
        {txt("slug", tr("Web address"), { required: true, pattern: "[a-z0-9]+(-[a-z0-9]+)*", placeholder: "phi-phi-two-dive-day" })}
        {txt("category", tr("Category"), { placeholder: "Diving, Snorkelling, Fishing, Wildlife…" })}
        {txt("duration_text", tr("Duration / times"), { placeholder: "Full day, 7:30am–5pm" })}
        <div className="sm:col-span-2">{txt("summary", tr("Short summary (shown on cards)"), { maxLength: 300 })}</div>
        <div className="sm:col-span-2">{area("description", tr("Full description"), tr("One paragraph per line."))}</div>
        <div className="sm:col-span-2">{txt("meeting_point", tr("Meeting point"), { placeholder: "Chalong Pier, gate 2 — or hotel pickup in Kata/Karon" })}</div>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-4 text-xl font-semibold text-ink-950">{tr("Prices (THB)")}</legend>
        {txt("price_thb", tr("Adult price"), { type: "number", min: 1, step: 1, required: true })}
        {txt("child_price_thb", tr("Child price (optional)"), { type: "number", min: 0, step: 1 })}
        {txt("child_age_note", tr("Child ages"), { placeholder: "4–11 years" })}
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-4 text-xl font-semibold text-ink-950">{tr("Availability")}</legend>
        {txt("daily_capacity", tr("Spots per day"), { type: "number", min: 1, required: true, defaultValue: t?.daily_capacity ?? 10 })}
        {txt("max_guests_per_booking", tr("Max guests per booking"), { type: "number", min: 1, required: true, defaultValue: t?.max_guests_per_booking ?? 10 })}
        {txt("min_guests", tr("Min guests per booking"), { type: "number", min: 1, required: true, defaultValue: t?.min_guests ?? 1 })}
        {txt("min_notice_days", tr("Book at least … days ahead"), { type: "number", min: 0, required: true, defaultValue: t?.min_notice_days ?? 1 })}
        {txt("max_advance_days", tr("Book up to … days ahead"), { type: "number", min: 1, required: true, defaultValue: t?.max_advance_days ?? 365 })}
        <div />
        {txt("available_from", tr("Season starts (optional)"), { type: "date" })}
        {txt("available_until", tr("Season ends (optional)"), { type: "date" })}
        <div className="sm:col-span-3">
          <span className="label">{tr("Runs on")}</span>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2 rounded-md border border-ink-300 px-3 py-2 text-[15px] hover:border-ink-500 has-[:checked]:border-ink-950 has-[:checked]:bg-orchid-soft">
                <input type="checkbox" name="operating_days" value={d} defaultChecked={days.includes(d)} className="sr-only" />
                {tr(weekdayShort[d])}
              </label>
            ))}
          </div>
          <p className="hint">{tr("Close specific dates (holidays, weather) in the Calendar.")}</p>
        </div>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-4 text-xl font-semibold text-ink-950">{tr("Details")}</legend>
        {area("included", tr("Included"), tr("One item per line."), "Hotel pickup\nLunch\nEquipment")}
        {area("not_included", tr("Not included"), tr("One item per line."), "National park fee")}
        {area("what_to_bring", tr("What to bring"), tr("One item per line."), "Swimwear\nSunscreen")}
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-4 text-xl font-semibold text-ink-950">{tr("Publishing")}</legend>
        <div>
          <label className="label" htmlFor="status">{tr("Status")}</label>
          <select className="input" id="status" name="status" defaultValue={t?.status ?? "draft"}>
            <option value="draft">{tr("Draft (hidden)")}</option><option value="active">{tr("Live (bookable)")}</option><option value="archived">{tr("Archived")}</option>
          </select>
        </div>
        {txt("sort_order", tr("Order on page"), { type: "number", min: 0, defaultValue: t?.sort_order ?? 0 })}
      </fieldset>
    </ActionForm>
  );
}
