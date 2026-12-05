import { saveBreederAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ui/action-form";
import type { Breeder } from "@/lib/types";

export function BreederForm({ breeder }: { breeder?: Breeder }) {
  const b = breeder;
  const field = (name: keyof Breeder, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} defaultValue={(b?.[name] as string) ?? ""} {...props} />
    </div>
  );
  return (
    <ActionForm action={saveBreederAction.bind(null, b?.id ?? null)} submitLabel={b ? "Save profile" : "Register breeder"}>
      <div className="grid gap-5 sm:grid-cols-2">
        {field("display_name", "Breeder name", { required: true })}
        {field("slug", "URL slug", { required: true, pattern: "[a-z0-9]+(-[a-z0-9]+)*", placeholder: "dave-brett" })}
        {field("business_name", "Business name")}
        {field("tagline", "Tagline", { placeholder: "Specialist breeder of Australian pythons" })}
        {field("location", "Location", { placeholder: "Chiang Mai, Thailand" })}
        {field("contact_phone", "Contact phone", { type: "tel" })}
        {field("whatsapp", "WhatsApp number", { type: "tel", placeholder: "+66…" })}
        {field("line_id", "LINE ID")}
        {field("public_email", "Public email", { type: "email" })}
      </div>
      <div>
        <label className="label" htmlFor="description">Description</label>
        <textarea className="input min-h-32" id="description" name="description" defaultValue={b?.description ?? ""} />
      </div>
      <div className="grid gap-5 rounded-2xl border border-bone-100/8 p-5 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="status">Account status</label>
          <select className="input" id="status" name="status" defaultValue={b?.status ?? "pending"}>
            <option value="pending">Pending</option><option value="active">Active (approved)</option><option value="suspended">Suspended</option>
          </select>
          <p className="hint">Suspending hides all of this breeder&apos;s listings.</p>
        </div>
        <div>
          <label className="label" htmlFor="verification_status">Verification</label>
          <select className="input" id="verification_status" name="verification_status" defaultValue={b?.verification_status ?? "unverified"}>
            <option value="unverified">Unverified</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option>
          </select>
        </div>
        <label className="flex items-center gap-2 pt-7 text-sm text-bone-300">
          <input type="checkbox" className="checkbox" name="is_featured" defaultChecked={b?.is_featured ?? false} /> Featured breeder
        </label>
      </div>
    </ActionForm>
  );
}
