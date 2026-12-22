import type { Operator } from "@/lib/types";
import { translator, type Lang } from "@/lib/i18n";

export function OperatorProfileFields({ op, lang = "en" }: { op?: Operator; lang?: Lang }) {
  const tr = translator(lang);
  const f = (name: keyof Operator, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} defaultValue={(op?.[name] as string | null) ?? ""} {...props} />
    </div>
  );
  return (
    <div className="space-y-5">
      {/* We use LINE. Any WhatsApp number saved earlier is kept, not shown. */}
      <input type="hidden" name="whatsapp" value={op?.whatsapp ?? ""} />
      <div className="grid gap-5 sm:grid-cols-2">
        {f("name", tr("Business name"), { required: true })}
        {f("tagline", tr("Tagline"), { placeholder: "Small-group diving around Koh Phi Phi" })}
        {f("location", tr("Location"), { placeholder: "Phuket, Thailand" })}
        <div>
          <label className="label" htmlFor="brand_color">{tr("Brand colour")}</label>
          <input className="h-11 w-full cursor-pointer rounded-lg border border-ink-300 bg-white p-1" type="color" id="brand_color" name="brand_color" defaultValue={op?.brand_color ?? "#0f766e"} />
        </div>
        {f("contact_phone", tr("Phone"), { type: "tel" })}
        {f("line_id", tr("LINE ID"), { placeholder: "@yourbusiness" })}
        {f("public_email", tr("Public email"), { type: "email" })}
        {f("website", tr("Website"), { type: "url", placeholder: "https://" })}
        {f("license_number", tr("Tour licence number (shown publicly)"), { placeholder: "TAT 00/00000" })}
      </div>
      <div>
        <label className="label" htmlFor="description">{tr("About the business")}</label>
        <textarea className="input min-h-28" id="description" name="description" defaultValue={op?.description ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="cancellation_policy">{tr("Cancellation policy (shown at checkout)")}</label>
        <textarea className="input min-h-20" id="cancellation_policy" name="cancellation_policy" defaultValue={op?.cancellation_policy ?? ""}
          placeholder="Free cancellation up to 48 hours before. Weather cancellations are fully refunded." />
      </div>
    </div>
  );
}
