import { brandStyle } from "@/components/site/brand";
import { BackLink } from "@/components/ui/back-link";
import { AD_PARAM, AD_WINDOW_DAYS, GROWTH_RATE, PLANS, PRO_BREAK_EVEN_THB, planLabel, type PlanId } from "@/config/pricing";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  inviteOperatorUserAction, removeStripeKeyAction, reviewDocumentAction, saveOperatorAdminAction,
  saveOperatorProfileAction, savePaymentSettingsAction, saveStripeKeyAction,
} from "@/app/actions/manage";
import { DOC_TYPES } from "@/components/manage/doc-types";
import { DocumentUploader } from "@/components/manage/documents";
import { OperatorImageUploader } from "@/components/manage/operator-image-uploader";
import { OperatorProfileFields } from "@/components/manage/operator-profile-fields";
import { PrivateLink } from "@/components/manage/private-link";
import { Notice, PageHeader } from "@/components/manage/ui";
import { OperatorLogo } from "@/components/site/operator-logo";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { siteConfig } from "@/config/site";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { documentStatusLabel, formatDay, operatorStatusLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { DocumentStatus, Operator, OperatorPrivate } from "@/lib/types";

/** Renders **bold** segments of a (translated) sentence. */
function rich(text: string) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}

type Doc = { id: string; doc_type: string; title: string; storage_path: string; status: DocumentStatus; expires_on: string | null; reviewer_notes: string | null; created_at: string };

export default async function OperatorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const m = await requireManager();
  const { id } = await params;
  const { created } = await searchParams;
  const { lang, tr } = await getTranslator();
  if (!m.isAdmin && m.operatorId !== id) notFound();
  const supabase = await createClient();
  const [{ data: op }, { data: priv }, { data: docs }, { data: users }, { data: notes }] = await Promise.all([
    supabase.from("operators").select("*").eq("id", id).maybeSingle(),
    supabase.from("operator_private").select("*").eq("operator_id", id).maybeSingle(),
    supabase.from("documents").select("*").eq("operator_id", id).order("created_at", { ascending: false }),
    m.isAdmin ? supabase.from("profiles").select("id").eq("operator_id", id) : Promise.resolve({ data: [] }),
    m.isAdmin ? supabase.from("operator_admin_notes").select("notes").eq("operator_id", id).maybeSingle<{ notes: string | null }>() : Promise.resolve({ data: null }),
  ]);
  if (!op) notFound();
  const o = op as Operator;
  const p = (priv ?? {}) as Partial<OperatorPrivate>;
  const pageUrl = `${siteConfig.url}/${o.slug}`;
  const webhookUrl = `${siteConfig.url}/api/stripe/webhook/${o.id}`;
  const typeLabel = Object.fromEntries(DOC_TYPES);

  return (
    <div className="max-w-4xl space-y-6" style={brandStyle(o.brand_color)}>
      <div>
        {m.isAdmin && <BackLink href="/manage/operators">Operators</BackLink>}
        <PageHeader title={m.isAdmin ? o.name : tr("Settings & payments")} description={m.isAdmin ? `/${o.slug}` : o.name}>
          <Badge tone={o.status === "active" ? "green" : o.status === "pending" ? "amber" : "red"}>{tr(operatorStatusLabel[o.status])}</Badge>
          {o.status === "active" && <Link href={`/${o.slug}`} target="_blank" className="btn btn-secondary btn-sm">{tr("View booking page")}</Link>}
        </PageHeader>
        {created && <Notice>Operator created. Next: upload licence & insurance, add payment details, then set Active.</Notice>}
        {o.status !== "active" && <Notice tone="amber">{tr("This booking page is not live yet.")} {m.isAdmin ? "Set the status to Active below when checks are done." : tr("We'll switch it on once your documents are checked.")}</Notice>}
      </div>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">{tr("Your booking link")}</h2>
        <p className="mb-3 text-sm text-ink-500">{tr("Share this on Facebook, Google Maps, LINE or your own website.")}</p>
        <p className="rounded-lg bg-mist px-4 py-3 nums text-sm break-all">{pageUrl}</p>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-xl">{tr("Card payments (Stripe)")}</h2>
        {p.stripe_key_hint ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 note note-paid">
            <span>{tr("Connected")}, <span className="nums">{p.stripe_key_hint}</span>, {p.stripe_mode === "live" ? tr("Live mode") : tr("Test mode (no real money)")}{p.stripe_webhook_secret_encrypted ? `, ${tr("webhook on")}` : ""}</span>
            <form action={removeStripeKeyAction.bind(null, o.id)}><SubmitButton className="btn btn-danger btn-sm" confirm={tr("Disconnect Stripe? Card payments will stop.")} pendingText="…">{tr("Disconnect")}</SubmitButton></form>
          </div>
        ) : <p className="note note-wait mb-5">{tr("Not connected — customers can't pay by card yet.")}</p>}
        <details className="mb-5 rounded-lg border border-ink-100 p-4 text-sm text-ink-700" open={!p.stripe_key_hint}>
          <summary className="cursor-pointer font-medium text-ink-950">{tr("How to connect (5 minutes)")}</summary>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5">
            <li>{rich(tr("Create or log in to your **Stripe Thailand** account at stripe.com and finish verification."))}</li>
            <li>{rich(tr("Go to **Developers → API keys → Create restricted key**. Name it \"Booking page\"."))}</li>
            <li>{rich(tr("Set **Checkout Sessions** to **Write**. Leave everything else as None. Create the key."))}</li>
            <li>{rich(tr("Copy the key (starts with rk_live_) and paste it below."))}</li>
            <li>{rich(tr("Recommended: in **Settings → Payment methods** turn on Apple Pay, Google Pay, Alipay and WeChat Pay, and in **Settings → Checkout** turn on **Adaptive Pricing** so tourists pay in their own currency."))}</li>
          </ol>
          <p className="mt-3">{rich(tr("Optional, for instant confirmations even if the customer closes their browser: **Developers → Webhooks → Add endpoint** with this URL and the events checkout.session.completed and checkout.session.async_payment_succeeded, then paste the signing secret below."))} <code className="block break-all">{webhookUrl}</code></p>
        </details>
        <ActionForm action={saveStripeKeyAction.bind(null, o.id)} submitLabel={p.stripe_key_hint ? tr("Replace key") : tr("Connect Stripe")} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="stripe_key">{tr("Restricted key")}</label><input className="input nums" id="stripe_key" name="stripe_key" type="password" autoComplete="off" placeholder="rk_live_…" /></div>
          <div><label className="label" htmlFor="webhook_secret">{tr("Webhook signing secret (optional)")}</label><input className="input nums" id="webhook_secret" name="webhook_secret" type="password" autoComplete="off" placeholder="whsec_…" /></div>
          <p className="hint sm:col-span-2">{tr("Keys are encrypted before they're stored and can only create payment pages — they can't move money out of your account.")}</p>
        </ActionForm>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">{tr("PromptPay (for Thai customers)")}</h2>
        <p className="mb-4 text-sm text-ink-500">{tr("Shown as a QR code. You confirm each payment yourself after checking your account.")}</p>
        <ActionForm action={savePaymentSettingsAction.bind(null, o.id)} submitLabel={tr("Save PromptPay")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="promptpay_id_type">{tr("PromptPay type")}</label>
              <select className="input" id="promptpay_id_type" name="promptpay_id_type" defaultValue={p.promptpay_id_type ?? ""}>
                <option value="">{tr("Not set (PromptPay off)")}</option><option value="phone">{tr("Mobile number")}</option><option value="national_id">{tr("National ID")}</option><option value="tax_id">{tr("Tax ID")}</option><option value="ewallet">{tr("e-Wallet ID")}</option>
              </select>
            </div>
            <div><label className="label" htmlFor="promptpay_id">{tr("PromptPay number")}</label><input className="input nums" id="promptpay_id" name="promptpay_id" defaultValue={p.promptpay_id ?? ""} /></div>
            <div><label className="label" htmlFor="payment_account_name">{tr("Account name (as banks show it)")}</label><input className="input" id="payment_account_name" name="payment_account_name" defaultValue={p.payment_account_name ?? ""} /></div>
            <div><label className="label" htmlFor="bank_name">{tr("Bank")}</label><input className="input" id="bank_name" name="bank_name" defaultValue={p.bank_name ?? ""} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="private_email">{tr("Email for booking notifications")}</label><input className="input" id="private_email" name="private_email" type="email" defaultValue={p.private_email ?? ""} /></div>
          </div>
        </ActionForm>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-xl">{tr("Booking page profile")}</h2>
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <OperatorLogo operator={o} size={64} />
          <OperatorImageUploader operatorId={o.id} field="logo_path" label={tr("Change logo")} lang={lang} />
          <OperatorImageUploader operatorId={o.id} field="cover_path" label={o.cover_path ? tr("Change cover photo") : tr("Add cover photo")} lang={lang} />
        </div>
        <ActionForm action={saveOperatorProfileAction.bind(null, o.id)} submitLabel={tr("Save profile")}><OperatorProfileFields op={o} lang={lang} /></ActionForm>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">{tr("Licence & insurance")}</h2>
        <p className="mb-4 text-sm text-ink-500">{tr("Private — only you and the platform admin can see these.")}</p>
        {(docs ?? []).length === 0 ? <p className="text-sm text-ink-500">{tr("No documents uploaded yet.")}</p> : (
          <ul className="divide-y divide-ink-100">
            {((docs ?? []) as Doc[]).map((d) => (
              <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{d.title}<PrivateLink kind="document" path={d.storage_path} label={tr("Open")} /></p>
                  <p className="text-sm text-ink-500">{typeLabel[d.doc_type] ? tr(typeLabel[d.doc_type]) : d.doc_type}{d.expires_on && `, ${tr("expires {date}", { date: formatDay(d.expires_on) })}`}</p>
                  {d.reviewer_notes && <p className="text-sm text-ink-700">{tr("Note:")} {d.reviewer_notes}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={d.status === "verified" ? "green" : d.status === "rejected" ? "red" : "amber"}>{tr(documentStatusLabel[d.status])}</Badge>
                  {m.isAdmin && d.status === "submitted" && (
                    <form className="flex items-center gap-2">
                      <input name="reviewer_notes" className="input h-8 w-36 py-1 text-sm" placeholder="Note" />
                      <button formAction={reviewDocumentAction.bind(null, d.id, "verified")} className="btn btn-primary btn-sm">Verify</button>
                      <button formAction={reviewDocumentAction.bind(null, d.id, "rejected")} className="btn btn-danger btn-sm">Reject</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 border-t border-ink-100 pt-5"><DocumentUploader operatorId={o.id} lang={lang} /></div>
      </section>

      {!m.isAdmin && (
        <section className="card p-6">
          <h2 className="mb-1 text-xl">{tr("Your plan")}</h2>
          <p className="text-sm text-ink-700">
            <strong>{planLabel[(p.plan ?? "starter") as PlanId]}</strong>: {tr("{rate}% of each paid booking", { rate: Number(p.commission_rate) })}
            {Number(p.monthly_fee_thb) ? <> {tr("+ ฿{fee} a month", { fee: Number(p.monthly_fee_thb).toLocaleString() })}</> : <>{tr(", no monthly fee")}</>}.{" "}
            {tr("Bookings that come from BeyondStride's own advertising: {rate}%.", { rate: Number(p.growth_rate ?? GROWTH_RATE) })}
          </p>
          <p className="mt-2 text-sm text-ink-500">{tr("Card and PromptPay processing fees are charged separately by the payment provider. You get one invoice a month.")} <Link href="/pricing" className="underline">{tr("See all plans")}</Link></p>
        </section>
      )}

      {m.isAdmin && (
        <>
          <section className="card p-6">
            <h2 className="mb-4 text-xl">Admin</h2>
            <ActionForm action={saveOperatorAdminAction.bind(null, o.id)} submitLabel="Save admin settings">
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="slug">Page address</label><input className="input" id="slug" name="slug" defaultValue={o.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></div>
                <div>
                  <label className="label" htmlFor="status">Status</label>
                  <select className="input" id="status" name="status" defaultValue={o.status}><option value="pending">Pending (page hidden)</option><option value="active">Active (page live)</option><option value="suspended">Suspended</option></select>
                </div>
                <div>
                  <label className="label" htmlFor="verification_status">Verification</label>
                  <select className="input" id="verification_status" name="verification_status" defaultValue={o.verification_status}><option value="unverified">Unverified</option><option value="pending">Pending</option><option value="verified">Verified (licence & insurance checked)</option><option value="rejected">Rejected</option></select>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="checkbox" name="is_featured" defaultChecked={o.is_featured} /> Show on the platform homepage</label>
              </div>
              <fieldset className="rounded-lg border border-ink-100 p-4">
                <legend className="px-2 text-sm font-semibold">Pricing plan</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="plan">Plan</label>
                    <select className="input" id="plan" name="plan" defaultValue={p.plan ?? "starter"}>
                      <option value="starter">Starter: {PLANS.starter.rate}% per booking, no monthly fee</option>
                      <option value="pro">Pro: {PLANS.pro.rate}% per booking + ฿{PLANS.pro.monthlyFee.toLocaleString()}/month</option>
                      <option value="custom">Custom (e.g. founding operator 2%): use the numbers below</option>
                    </select>
                    <p className="hint">Starter and Pro always use the standard prices. Pro is cheaper for the operator above about ฿{PRO_BREAK_EVEN_THB.toLocaleString()} online sales a month.</p>
                  </div>
                  <div><label className="label" htmlFor="commission_rate">Custom rate per booking (%)</label><input className="input" id="commission_rate" name="commission_rate" type="number" step="0.01" min="0" max="100" defaultValue={p.commission_rate ?? PLANS.starter.rate} /></div>
                  <div><label className="label" htmlFor="monthly_fee_thb">Custom monthly fee (฿)</label><input className="input" id="monthly_fee_thb" name="monthly_fee_thb" type="number" step="1" min="0" defaultValue={p.monthly_fee_thb ?? 0} /></div>
                  <div><label className="label" htmlFor="growth_rate">Rate on bookings from our ads (%)</label><input className="input" id="growth_rate" name="growth_rate" type="number" step="0.01" min="0" max="100" defaultValue={p.growth_rate ?? GROWTH_RATE} required /></div>
                  <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" className="checkbox" name="billing_hold_override" defaultChecked={!!p.billing_hold_override} /> Keep taking bookings even if invoices are overdue</label>
                </div>
                <p className="mt-3 text-sm text-ink-500">Currently: <strong>{planLabel[(p.plan ?? "starter") as PlanId]}</strong>, {Number(p.commission_rate)}% per booking{Number(p.monthly_fee_thb) ? ` + ฿${Number(p.monthly_fee_thb).toLocaleString()}/month` : ""}, {Number(p.growth_rate ?? GROWTH_RATE)}% on bookings from our ads. Changes apply to new bookings.</p>
              </fieldset>
              <div><label className="label" htmlFor="admin_notes">Admin notes (private)</label><textarea className="input min-h-20" id="admin_notes" name="admin_notes" defaultValue={notes?.notes ?? ""} /></div>
            </ActionForm>
          </section>
          <section className="card p-6">
            <h2 className="mb-1 text-xl">Ad links</h2>
            <p className="mb-3 text-sm text-ink-500">Use this link in Facebook or Google ads you run for this operator. Bookings made within {AD_WINDOW_DAYS} days of clicking it are marked &ldquo;from our ads&rdquo; and charged at {Number(p.growth_rate ?? GROWTH_RATE)}%. Change the end to name each campaign.</p>
            <code className="block break-all rounded-lg bg-ink-100 p-3 text-sm">{`${siteConfig.url}/${o.slug}?${AD_PARAM}=campaign-name`}</code>
          </section>
          <section className="card p-6">
            <h2 className="mb-1 text-xl">Operator login</h2>
            <p className="mb-4 text-sm text-ink-500">{users?.length ? `${users.length} login(s) linked.` : "No login yet."} The operator gets an email to set a password, then sees only their own bookings and settings.</p>
            <ActionForm action={inviteOperatorUserAction.bind(null, o.id)} submitLabel="Send invitation" className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1"><label className="label" htmlFor="invite">Email</label><input className="input" id="invite" name="email" type="email" required /></div>
            </ActionForm>
          </section>
        </>
      )}
    </div>
  );
}
