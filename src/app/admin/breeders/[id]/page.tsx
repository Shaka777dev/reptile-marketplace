import Link from "next/link";
import { notFound } from "next/navigation";
import { inviteBreederUserAction, saveBreederPrivateAction } from "@/app/actions/admin";
import { BreederForm } from "@/components/admin/breeder-form";
import { DocumentList, type DocRow } from "@/components/admin/document-list";
import { DocumentUploader } from "@/components/admin/document-uploader";
import { LogoUploader } from "@/components/admin/logo-uploader";
import { PageHeader, Stat } from "@/components/admin/stat";
import { BreederAvatar } from "@/components/site/breeder-feature";
import { ActionForm } from "@/components/ui/action-form";
import { formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Breeder, BreederPrivate } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };
type Summary = { sales_count: number; sales_total: number; commission_earned: number; commission_collected: number; commission_outstanding: number; breeder_id: string };

export default async function EditBreederPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created } = await searchParams;
  const supabase = await createClient();
  const [{ data: breeder }, { data: priv }, { data: docs }, { data: summary }, { data: users }] = await Promise.all([
    supabase.from("breeders").select("*").eq("id", id).maybeSingle(),
    supabase.from("breeder_private").select("*").eq("breeder_id", id).maybeSingle(),
    supabase.from("documents").select("*").eq("breeder_id", id).is("animal_id", null).order("created_at", { ascending: false }),
    supabase.rpc("breeder_sales_summary"),
    supabase.from("profiles").select("id, full_name").eq("breeder_id", id),
  ]);
  if (!breeder) notFound();
  const b = breeder as Breeder;
  const p = (priv ?? {}) as Partial<BreederPrivate>;
  const s = ((summary ?? []) as Summary[]).find((x) => x.breeder_id === id);

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <Link href="/admin/breeders" className="text-sm text-bone-500 hover:text-bone-100">← Breeders</Link>
        <PageHeader title={b.display_name} description={b.business_name ?? undefined}>
          <Link href={`/admin/orders?breeder=${b.id}`} className="btn btn-secondary btn-sm">Orders</Link>
          <Link href={`/admin/animals?breeder=${b.id}`} className="btn btn-secondary btn-sm">Animals</Link>
          {b.status === "active" && <Link href={`/breeders/${b.slug}`} target="_blank" className="btn btn-secondary btn-sm">Public profile ↗</Link>}
        </PageHeader>
        {created && <p className="rounded-xl bg-forest-900/40 p-3 text-sm text-forest-300">Breeder registered. Now add payment details and set them Active.</p>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sales" value={s?.sales_count ?? 0} hint={formatTHB(s?.sales_total ?? 0)} />
        <Stat label="Commission earned" value={formatTHB(s?.commission_earned ?? 0)} />
        <Stat label="Collected" value={formatTHB(s?.commission_collected ?? 0)} tone="green" />
        <Stat label="Outstanding" value={formatTHB(s?.commission_outstanding ?? 0)} tone={s?.commission_outstanding ? "amber" : undefined} />
      </div>

      <section className="card p-6">
        <div className="mb-6 flex items-center gap-4">
          <BreederAvatar breeder={b} size={72} />
          <LogoUploader breederId={b.id} />
        </div>
        <BreederForm breeder={b} />
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">Payment & commission</h2>
        <p className="mb-5 text-sm text-bone-500">Private. Customers only see PromptPay details on their own order page, and the breeder can never change their commission.</p>
        <ActionForm action={saveBreederPrivateAction.bind(null, b.id)} submitLabel="Save payment settings">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="commission_rate">Commission rate (%)</label>
              <input className="input" id="commission_rate" name="commission_rate" type="number" step="0.01" min="0" max="100" defaultValue={p.commission_rate ?? 10} required />
              <p className="hint">Locked into each order when it&apos;s placed.</p>
            </div>
            <div>
              <label className="label" htmlFor="promptpay_id_type">PromptPay type</label>
              <select className="input" id="promptpay_id_type" name="promptpay_id_type" defaultValue={p.promptpay_id_type ?? ""}>
                <option value="">Not set</option>
                <option value="phone">Mobile number</option>
                <option value="national_id">National ID</option>
                <option value="tax_id">Tax ID (company)</option>
                <option value="ewallet">e-Wallet ID</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="promptpay_id">PromptPay ID</label>
              <input className="input font-mono" id="promptpay_id" name="promptpay_id" defaultValue={p.promptpay_id ?? ""} autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="payment_account_name">Account name (as shown in banking apps)</label>
              <input className="input" id="payment_account_name" name="payment_account_name" defaultValue={p.payment_account_name ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="bank_name">Bank</label>
              <input className="input" id="bank_name" name="bank_name" defaultValue={p.bank_name ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="private_email">Private email</label>
              <input className="input" id="private_email" name="private_email" type="email" defaultValue={p.private_email ?? ""} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="admin_notes">Admin notes</label>
            <textarea className="input min-h-24" id="admin_notes" name="admin_notes" defaultValue={p.admin_notes ?? ""} />
          </div>
        </ActionForm>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">Breeder documents</h2>
        <p className="mb-4 text-sm text-bone-500">Identity, business registration, facility and stock-origin permits.</p>
        <DocumentList docs={(docs ?? []) as DocRow[]} />
        <div className="mt-6 border-t border-bone-100/8 pt-6"><DocumentUploader breederId={b.id} animalId={null} /></div>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">Breeder login</h2>
        <p className="mb-4 text-sm text-bone-500">
          Optional. Gives the breeder a simple dashboard to see their listings, orders and commission.
          {users?.length ? ` ${users.length} login${users.length > 1 ? "s" : ""} linked.` : " No login linked yet."}
        </p>
        <ActionForm action={inviteBreederUserAction.bind(null, b.id)} submitLabel="Send invitation" className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label className="label" htmlFor="invite-email">Breeder&apos;s email</label>
            <input className="input" id="invite-email" name="email" type="email" required />
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
