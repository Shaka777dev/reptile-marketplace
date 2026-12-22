import { BackLink } from "@/components/ui/back-link";
import Link from "next/link";
import { notFound } from "next/navigation";
import { approveApplicationAction, rejectApplicationAction } from "@/app/actions/manage";
import { ApplicationFileLink } from "@/components/manage/private-link";
import { Notice } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { ACTIVITIES } from "@/config/activities";
import { PLANS } from "@/config/pricing";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, safeExternalUrl, slugify } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type App = {
  id: string; business_name: string; contact_name: string; email: string; phone: string | null; line_id: string | null;
  location: string | null; activities: string[]; website: string | null; licence_number: string; preferred_slug: string | null;
  message: string | null; licence_path: string | null; insurance_path: string | null; status: string; ip: string | null;
  user_agent: string | null; created_at: string; reviewed_at: string | null; review_note: string | null; operator_id: string | null;
};

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("operator_applications").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as App;
  const [{ count: sameEmail }, { data: existingSlug }] = await Promise.all([
    supabase.from("operator_applications").select("id", { count: "exact", head: true }).ilike("email", a.email).neq("id", a.id),
    supabase.from("operators").select("id").eq("slug", a.preferred_slug ?? slugify(a.business_name)).maybeSingle(),
  ]);
  const suggestedSlug = (a.preferred_slug ?? slugify(a.business_name)).slice(0, 60);
  const website = safeExternalUrl(a.website);
  const activityNames = a.activities.map((k) => ACTIVITIES.find(([x]) => x === k)?.[1] ?? k);

  return (
    <div className="max-w-3xl space-y-6">
      <BackLink href="/manage/applications">Applications</BackLink>
      <div>
        <h1 className="text-3xl">{a.business_name}</h1>
        <p className="mt-1 text-ink-500">Applied {formatDateTime(a.created_at)}{a.location ? `, ${a.location}` : ""}</p>
      </div>

      {a.status !== "submitted" && (
        <Notice tone={a.status === "approved" ? "green" : "amber"}>
          This application was {a.status === "approved" ? "approved" : a.status === "spam" ? "marked as spam" : "declined"} {a.reviewed_at ? formatDateTime(a.reviewed_at) : ""}.
          {a.operator_id && <> <Link href={`/manage/operators/${a.operator_id}`} className="underline">Open operator</Link></>}
          {a.review_note && <> Note: {a.review_note}</>}
        </Notice>
      )}
      {(sameEmail ?? 0) > 0 && <Notice tone="amber">This email has applied {sameEmail} other time(s). Check it isn&apos;t a duplicate.</Notice>}

      <section className="card grid gap-4 p-6 text-sm sm:grid-cols-2">
        <div><p className="text-ink-500">Contact</p><p className="font-medium">{a.contact_name}</p><p>{a.email}</p>{a.phone && <p>{a.phone}</p>}{a.line_id && <p>LINE: {a.line_id}</p>}</div>
        <div><p className="text-ink-500">TAT licence number</p><p className="font-medium">{a.licence_number}</p>
          <p className="mt-2 text-sm text-ink-500">Check it on the Department of Tourism licence search before approving.</p></div>
        <div><p className="text-ink-500">Activities</p><p>{activityNames.length ? activityNames.join(", ") : "Not given"}</p></div>
        <div><p className="text-ink-500">Website / Facebook</p>{website ? <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-hibiscus underline">{website}</a> : <p>Not given</p>}</div>
        {a.message && <div className="sm:col-span-2"><p className="text-ink-500">Message</p><p className="whitespace-pre-line">{a.message}</p></div>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          {a.licence_path && <ApplicationFileLink applicationId={a.id} which="licence" label="View licence" />}
          {a.insurance_path ? <ApplicationFileLink applicationId={a.id} which="insurance" label="View insurance" /> : <span className="text-sm text-ink-500">No insurance uploaded</span>}
        </div>
        <p className="text-sm text-ink-500 sm:col-span-2">Sent from {a.ip ?? "unknown IP"}{a.user_agent ? `, ${a.user_agent.slice(0, 80)}` : ""}</p>
      </section>

      {a.status === "submitted" && (
        <div className="grid gap-6 sm:grid-cols-2">
          <section className="card p-6">
            <h2 className="mb-1 text-xl">Approve</h2>
            <p className="mb-4 text-sm text-ink-500">Creates the operator as <strong>Pending</strong> (page hidden), copies their documents, and emails them a link to set a password. Activate their page once their tours are ready.</p>
            <ActionForm action={approveApplicationAction.bind(null, a.id)} submitLabel="Approve and send invite" pendingText="Approving…" confirm={`Approve ${a.business_name} and email ${a.email}?`}>
              <div>
                <label className="label" htmlFor="slug">Page address</label>
                <input className="input" id="slug" name="slug" defaultValue={suggestedSlug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} />
                {existingSlug && <p className="hint text-amber-700">Already taken. Choose another.</p>}
              </div>
              <div>
                <label className="label" htmlFor="plan">Plan</label>
                <select className="input" id="plan" name="plan" defaultValue="starter">
                  <option value="starter">Starter ({PLANS.starter.rate}%)</option>
                  <option value="pro">Pro ({PLANS.pro.rate}% + ฿{PLANS.pro.monthlyFee.toLocaleString()}/month)</option>
                  <option value="custom">Custom rate (e.g. founding 2%)</option>
                </select>
              </div>
              <div><label className="label" htmlFor="commission_rate">Custom rate (%)</label><input className="input" id="commission_rate" name="commission_rate" type="number" step="0.01" min="0" max="100" defaultValue={2} /></div>
            </ActionForm>
          </section>
          <section className="card p-6">
            <h2 className="mb-1 text-xl">Decline</h2>
            <p className="mb-4 text-sm text-ink-500">Nothing is created. Mark obvious junk as spam: its files are deleted.</p>
            <ActionForm action={rejectApplicationAction.bind(null, a.id)} submitLabel="Decline" submitClassName="btn btn-danger" confirm="Decline this application?">
              <div><label className="label" htmlFor="review_note">Reason (optional)</label><textarea className="input min-h-20" id="review_note" name="review_note" maxLength={1000} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="checkbox" name="notify" /> Email the reason to the applicant</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="checkbox" name="spam" /> This is spam</label>
            </ActionForm>
          </section>
        </div>
      )}
    </div>
  );
}
