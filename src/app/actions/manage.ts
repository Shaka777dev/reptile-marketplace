"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DOC_TYPES } from "@/components/manage/doc-types";
import { PLANS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { assertAdmin, assertCanManage, assertManager } from "@/lib/auth";
import { encryptSecret, secretHint } from "@/lib/crypto";
import { dbErrorMessage } from "@/lib/format";
import { sendBookingConfirmation } from "@/lib/notify";
import { reconcileCardBooking } from "@/lib/payments";
import { normalizePromptPayId } from "@/lib/promptpay";
import { StripeError, verifyStripeKey } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, PromptPayIdType } from "@/lib/types";
import { firstError, formToObject, operatorAdminSchema, operatorSchema, paymentSettingsSchema, tourSchema } from "@/lib/validation";

// Every action checks the role here; Row Level Security and the database
// functions enforce the same rules again.

function refreshPublic() {
  revalidatePath("/", "layout");
}

// Server action arguments come straight from the browser and can be anything,
// so every id, path and choice is checked here before it reaches the database.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(v: unknown): string {
  if (typeof v !== "string" || !UUID_RE.test(v)) throw new Error("Invalid request");
  return v;
}
/** Storage paths we generate: {uuid}/... with safe characters only. */
function safePath(v: unknown, prefix: string): string {
  if (typeof v !== "string" || v.length > 300 || !v.startsWith(prefix) || v.includes("..") || !/^[0-9a-zA-Z/_.-]+$/.test(v)) {
    throw new Error("Invalid file path");
  }
  return v;
}
const BOOKING_STATUSES = ["pending_payment", "payment_reported", "confirmed", "completed", "cancelled", "refunded", "expired"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------
export async function confirmManualPaymentAction(bookingId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  uuid(bookingId);
  if (fd.get("verified") !== "on") return { ok: false, message: "Tick the box to confirm the money is in your account." };
  const amount = Number(fd.get("received_amount"));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return { ok: false, message: "Enter the amount you received." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_manual_payment", {
    p_booking_id: bookingId,
    p_received_amount: amount,
    p_note: String(fd.get("note") ?? "").trim().slice(0, 1000) || null,
  });
  if (error) return { ok: false, message: error.message };
  await sendBookingConfirmation(bookingId);
  revalidatePath(`/manage/bookings/${bookingId}`);
  return { ok: true, message: "Payment confirmed — the customer has been emailed." };
}

export async function setBookingStatusAction(bookingId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  uuid(bookingId);
  const status = String(fd.get("status"));
  if (!(BOOKING_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Choose a valid status." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
    p_note: String(fd.get("note") ?? "").trim().slice(0, 1000) || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/manage/bookings/${bookingId}`);
  return { ok: true, message: "Booking updated." };
}

export async function checkCardPaymentAction(bookingId: string) {
  const m = await assertManager();
  uuid(bookingId);
  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select("id, operator_id, stripe_session_id, status, payment_method")
    .eq("id", bookingId)
    .single();
  if (!b) return;
  assertCanManage(m, b.operator_id);
  await reconcileCardBooking(b);
  revalidatePath(`/manage/bookings/${bookingId}`);
}

export async function saveBookingNotesAction(bookingId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  uuid(bookingId);
  const supabase = await createClient();
  const { error } = await supabase.from("bookings")
    .update({ operator_notes: String(fd.get("operator_notes") ?? "").trim().slice(0, 5000) || null }).eq("id", bookingId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  return { ok: true, message: "Notes saved." };
}

export async function evidenceUrlAction(path: string) {
  await assertManager();
  safePath(path, "");
  uuid(path.split("/")[0]);
  const supabase = await createClient();
  const { data } = await supabase.storage.from("payment-evidence").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Calendar: closed dates
// ---------------------------------------------------------------------------
export async function blockDateAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  const from = String(fd.get("from") ?? "");
  const to = String(fd.get("to") ?? "") || from;
  const tourId = String(fd.get("tour_id") ?? "") || null;
  if (tourId) uuid(tourId);
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 200) || null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return { ok: false, message: "Choose a valid date range." };
  const days: string[] = [];
  for (let d = new Date(from + "T00:00:00Z"); d <= new Date(to + "T00:00:00Z") && days.length <= 366; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  const supabase = await createClient();
  let existingQ = supabase.from("blocked_dates").select("day").eq("operator_id", operatorId).gte("day", from).lte("day", to);
  existingQ = tourId ? existingQ.eq("tour_id", tourId) : existingQ.is("tour_id", null);
  const { data: existing } = await existingQ;
  const taken = new Set((existing ?? []).map((r: { day: string }) => r.day));
  const rows = days.filter((day) => !taken.has(day)).map((day) => ({ operator_id: operatorId, tour_id: tourId, day, reason }));
  if (rows.length) {
    const { error } = await supabase.from("blocked_dates").insert(rows);
    if (error) return { ok: false, message: dbErrorMessage(error) };
  }
  revalidatePath("/manage/calendar");
  return { ok: true, message: `Closed ${days.length} day${days.length > 1 ? "s" : ""}. Existing bookings are not affected.` };
}

export async function unblockDateAction(blockId: string) {
  await assertManager();
  uuid(blockId);
  const supabase = await createClient();
  await supabase.from("blocked_dates").delete().eq("id", blockId);
  revalidatePath("/manage/calendar");
}

// ---------------------------------------------------------------------------
// Tours
// ---------------------------------------------------------------------------
export async function saveTourAction(tourId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  if (tourId !== null) uuid(tourId);
  const raw = formToObject(fd, [], ["operating_days"]);
  if (!m.isAdmin) raw.operator_id = m.operatorId;
  const parsed = tourSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  for (const d of [parsed.data.available_from, parsed.data.available_until]) {
    if (d && !DATE_RE.test(d)) return { ok: false, message: "Use a valid date." };
  }
  assertCanManage(m, parsed.data.operator_id);
  const supabase = await createClient();
  if (!tourId) {
    const { data, error } = await supabase.from("tours").insert(parsed.data).select("id").single();
    if (error) return { ok: false, message: dbErrorMessage(error) };
    redirect(`/manage/tours/${data.id}?created=1`);
  }
  const { error } = await supabase.from("tours").update(parsed.data).eq("id", tourId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/manage/tours");
  refreshPublic();
  return { ok: true, message: parsed.data.status === "active" ? "Saved — this tour is live." : "Saved." };
}

export async function setTourFeaturedAction(tourId: string, featured: boolean) {
  await assertAdmin();
  uuid(tourId);
  const supabase = await createClient();
  await supabase.from("tours").update({ is_featured: featured === true }).eq("id", tourId);
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function deleteTourAction(tourId: string) {
  await assertManager();
  uuid(tourId);
  const supabase = await createClient();
  const { count } = await supabase.from("bookings").select("id", { count: "exact", head: true }).eq("tour_id", tourId);
  if (count) {
    await supabase.from("tours").update({ status: "archived" }).eq("id", tourId);
    redirect(`/manage/tours/${tourId}?notice=archived`);
  }
  const { data: imgs } = await supabase.from("tour_images").select("storage_path").eq("tour_id", tourId);
  const { error } = await supabase.from("tours").delete().eq("id", tourId);
  if (error) redirect(`/manage/tours/${tourId}?notice=delete-failed`);
  if (imgs?.length) await supabase.storage.from("tour-images").remove(imgs.map((i) => i.storage_path));
  refreshPublic();
  redirect("/manage/tours?deleted=1");
}

export async function addTourImageAction(tourId: string, path: string, width: number, height: number, alt: string) {
  const m = await assertManager();
  uuid(tourId);
  const supabase = await createClient();
  const { data: tour } = await supabase.from("tours").select("operator_id").eq("id", tourId).single();
  if (!tour) throw new Error("Tour not found");
  assertCanManage(m, tour.operator_id);
  safePath(path, `${tour.operator_id}/${tourId}/`);
  if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 10000)) throw new Error("Invalid image size");
  alt = typeof alt === "string" ? alt.trim().slice(0, 200) : "";
  const { count } = await supabase.from("tour_images").select("id", { count: "exact", head: true }).eq("tour_id", tourId);
  const { error } = await supabase.from("tour_images").insert({ tour_id: tourId, storage_path: path, width, height, alt_text: alt || null, sort_order: count ?? 0 });
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function deleteTourImageAction(imageId: string, tourId: string) {
  await assertManager();
  uuid(imageId); uuid(tourId);
  const supabase = await createClient();
  const { data } = await supabase.from("tour_images").select("storage_path").eq("id", imageId).single();
  await supabase.from("tour_images").delete().eq("id", imageId);
  if (data?.storage_path) await supabase.storage.from("tour-images").remove([data.storage_path]);
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function makeCoverImageAction(imageId: string, tourId: string) {
  await assertManager();
  uuid(imageId); uuid(tourId);
  const supabase = await createClient();
  const { data: imgs } = await supabase.from("tour_images").select("id").eq("tour_id", tourId).order("sort_order");
  const ordered = [imageId, ...(imgs ?? []).map((i) => i.id).filter((id) => id !== imageId)];
  await Promise.all(ordered.map((id, i) => supabase.from("tour_images").update({ sort_order: i }).eq("id", id)));
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

// ---------------------------------------------------------------------------
// Operators
// ---------------------------------------------------------------------------
export async function createOperatorAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const base = operatorSchema.safeParse(formToObject(fd));
  const admin = operatorAdminSchema.safeParse({ ...formToObject(fd, ["is_featured"]), status: "pending", verification_status: "unverified" });
  if (!base.success) return { ok: false, message: firstError(base.error) };
  if (!admin.success) return { ok: false, message: firstError(admin.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from("operators").insert({ ...base.data, ...admin.data }).select("id").single();
  if (error) return { ok: false, message: dbErrorMessage(error) };
  redirect(`/manage/operators/${data.id}?created=1`);
}

export async function saveOperatorProfileAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  const parsed = operatorSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("operators").update(parsed.data).eq("id", operatorId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  refreshPublic();
  return { ok: true, message: "Profile saved." };
}

export async function saveOperatorAdminAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  uuid(operatorId);
  const parsed = operatorAdminSchema.safeParse(formToObject(fd, ["is_featured"]));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  // Plan: Starter/Pro use the standard prices; Custom uses what the admin typed (e.g. founding 2%).
  const plan = String(fd.get("plan") ?? "starter");
  if (plan !== "starter" && plan !== "pro" && plan !== "custom") return { ok: false, message: "Choose a plan." };
  const num = (k: string) => Number(fd.get(k));
  let rate = num("commission_rate");
  let fee = num("monthly_fee_thb");
  if (plan !== "custom") { rate = PLANS[plan].rate; fee = PLANS[plan].monthlyFee; }
  const growth = num("growth_rate");
  if (![rate, growth].every((r) => Number.isFinite(r) && r >= 0 && r <= 100)) return { ok: false, message: "Rates must be between 0 and 100%." };
  if (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000) return { ok: false, message: "Enter a valid monthly fee." };

  const supabase = await createClient();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    supabase.from("operators").update(parsed.data).eq("id", operatorId),
    supabase.from("operator_private").update({
      plan, commission_rate: rate, monthly_fee_thb: fee, growth_rate: growth,
      billing_hold_override: fd.get("billing_hold_override") === "on",
      admin_notes: String(fd.get("admin_notes") ?? "").trim().slice(0, 5000) || null,
    }).eq("operator_id", operatorId),
  ]);
  if (e1 || e2) return { ok: false, message: dbErrorMessage(e1 ?? e2) };
  refreshPublic();
  revalidatePath(`/manage/operators/${operatorId}`);
  return { ok: true, message: `Saved. ${plan === "custom" ? "Custom" : PLANS[plan].name} plan: ${rate}% per booking${fee ? ` + ฿${fee.toLocaleString()}/month` : ""}, ${growth}% on bookings from our ads. Applies to new bookings.` };
}

export async function savePaymentSettingsAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  const parsed = paymentSettingsSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  if (Boolean(v.promptpay_id) !== Boolean(v.promptpay_id_type)) return { ok: false, message: "Enter both the PromptPay type and number, or leave both empty." };
  if (v.promptpay_id && v.promptpay_id_type) {
    try { normalizePromptPayId(v.promptpay_id_type as PromptPayIdType, v.promptpay_id); } catch (e) { return { ok: false, message: (e as Error).message }; }
  }
  const supabase = await createClient();
  const { error } = await supabase.from("operator_private").update(v).eq("operator_id", operatorId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  refreshPublic();
  return { ok: true, message: "PromptPay settings saved." };
}

export async function saveStripeKeyAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  const key = String(fd.get("stripe_key") ?? "").trim();
  const webhook = String(fd.get("webhook_secret") ?? "").trim();
  const update: Record<string, string | null> = {};
  if (key) {
    try {
      const info = await verifyStripeKey(key);
      update.stripe_key_encrypted = encryptSecret(key);
      update.stripe_key_hint = secretHint(key);
      update.stripe_mode = info.mode;
    } catch (e) {
      const msg = e instanceof StripeError
        ? e.status === 401 ? "Stripe rejected this key. Check you copied it fully."
          : e.status === 403 ? "This key is missing the 'Checkout Sessions: Write' permission."
          : e.message
        : (e as Error).message;
      return { ok: false, message: msg };
    }
  }
  if (webhook) {
    if (!/^whsec_[A-Za-z0-9+/=_-]{10,200}$/.test(webhook)) return { ok: false, message: "The webhook signing secret starts with whsec_." };
    update.stripe_webhook_secret_encrypted = encryptSecret(webhook);
  }
  if (!Object.keys(update).length) return { ok: false, message: "Paste a key to save." };
  // Encrypted columns are written with the service role after the permission check above.
  const { error } = await createServiceClient().from("operator_private").update(update).eq("operator_id", operatorId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`/manage/operators/${operatorId}`);
  refreshPublic();
  return { ok: true, message: key ? `Stripe connected (${update.stripe_mode} mode). Card payments are now on.` : "Webhook secret saved." };
}

export async function removeStripeKeyAction(operatorId: string) {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  await createServiceClient().from("operator_private")
    .update({ stripe_key_encrypted: null, stripe_key_hint: null, stripe_mode: null, stripe_webhook_secret_encrypted: null })
    .eq("operator_id", operatorId);
  revalidatePath(`/manage/operators/${operatorId}`);
  refreshPublic();
}

export async function setOperatorImageAction(operatorId: string, field: "logo_path" | "cover_path", path: string) {
  const m = await assertManager();
  assertCanManage(m, uuid(operatorId));
  if (field !== "logo_path" && field !== "cover_path") throw new Error("Invalid request"); // never let the browser pick the column
  safePath(path, `${operatorId}/`);
  const supabase = await createClient();
  const update = field === "logo_path" ? { logo_path: path } : { cover_path: path };
  await supabase.from("operators").update(update).eq("id", operatorId);
  revalidatePath(`/manage/operators/${operatorId}`);
  refreshPublic();
}

export async function inviteOperatorUserAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  uuid(operatorId);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  const service = createServiceClient();
  const { data, error } = await service.auth.admin.inviteUserByEmail(email, { redirectTo: `${siteConfig.url}/auth/callback` });
  if (error || !data.user) return { ok: false, message: error?.message ?? "Could not invite user." };
  const { error: pErr } = await service.from("profiles").upsert({ id: data.user.id, role: "operator", operator_id: operatorId });
  if (pErr) return { ok: false, message: pErr.message };
  return { ok: true, message: `Invitation sent to ${email}. They'll set a password and land in their dashboard.` };
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export async function addDocumentAction(input: { operatorId: string; docType: string; title: string; path: string; expiresOn: string | null }) {
  const m = await assertManager();
  if (!input || typeof input !== "object") throw new Error("Invalid request");
  assertCanManage(m, uuid(input.operatorId));
  if (!DOC_TYPES.some(([t]) => t === input.docType)) throw new Error("Invalid document type");
  safePath(input.path, `${input.operatorId}/`);
  if (input.expiresOn !== null && !DATE_RE.test(String(input.expiresOn))) throw new Error("Invalid expiry date");
  const title = String(input.title ?? "").trim().slice(0, 160) || "Document";
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    operator_id: input.operatorId, doc_type: input.docType, title, storage_path: input.path,
    expires_on: input.expiresOn, status: "submitted", uploaded_by: m.userId,
  });
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/manage/operators/${input.operatorId}`);
}

export async function reviewDocumentAction(docId: string, status: "verified" | "rejected", fd: FormData) {
  const m = await assertAdmin();
  uuid(docId);
  if (status !== "verified" && status !== "rejected") throw new Error("Invalid request");
  const supabase = await createClient();
  const { data } = await supabase.from("documents")
    .update({ status, reviewer_notes: String(fd.get("reviewer_notes") ?? "").trim().slice(0, 2000) || null, reviewed_by: m.userId, reviewed_at: new Date().toISOString() })
    .eq("id", docId).select("operator_id").single();
  if (data) revalidatePath(`/manage/operators/${data.operator_id}`);
}

export async function documentUrlAction(path: string) {
  await assertManager();
  safePath(path, "");
  uuid(path.split("/")[0]);
  const supabase = await createClient();
  const { data } = await supabase.storage.from("operator-docs").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Commission
// ---------------------------------------------------------------------------
export async function recordCommissionPaymentAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  uuid(operatorId);
  const ids = fd.getAll("commission_id").map(String);
  if (!ids.length) return { ok: false, message: "Select at least one booking." };
  if (ids.length > 1000 || !ids.every((id) => UUID_RE.test(id))) return { ok: false, message: "Invalid selection." };
  const paidOn = String(fd.get("paid_on") ?? "");
  if (paidOn && !DATE_RE.test(paidOn)) return { ok: false, message: "Use a valid payment date." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_commission_payment", {
    p_operator_id: operatorId, p_commission_ids: ids,
    p_method: String(fd.get("method") ?? "").trim().slice(0, 60) || null,
    p_reference: String(fd.get("reference") ?? "").trim().slice(0, 120) || null,
    p_notes: String(fd.get("notes") ?? "").trim().slice(0, 2000) || null,
    p_paid_on: paidOn || null,
    p_period: String(fd.get("period") ?? "").trim().slice(0, 40) || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/manage/commission");
  return { ok: true, message: `Recorded payment for ${ids.length} booking${ids.length > 1 ? "s" : ""}.` };
}

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------
export async function markEnquiryHandledAction(id: string) {
  await assertManager();
  uuid(id);
  const supabase = await createClient();
  await supabase.from("enquiries").update({ status: "handled" }).eq("id", id);
  revalidatePath("/manage/enquiries");
}

// ---------------------------------------------------------------------------
// Platform invoices (BeyondStride's monthly bill to each operator)
// ---------------------------------------------------------------------------
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function generateInvoicesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const period = String(fd.get("period") ?? "");
  if (!PERIOD_RE.test(period)) return { ok: false, message: "Choose a month." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_platform_invoices", { p_period: period });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/manage/invoices");
  const n = Number(data) || 0;
  return { ok: true, message: n ? `Created ${n} invoice${n > 1 ? "s" : ""}. Operators can see and pay them in their dashboard.` : "Nothing new to invoice for that month." };
}

export async function reportInvoicePaymentAction(invoiceId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  uuid(invoiceId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_invoice_payment", {
    p_invoice_id: invoiceId, p_reference: String(fd.get("reference") ?? "").trim().slice(0, 120) || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/manage/invoices");
  return { ok: true, message: "Thanks! We'll confirm it once we see the payment." };
}

export async function markInvoicePaidAction(invoiceId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  uuid(invoiceId);
  const paidOn = String(fd.get("paid_on") ?? "");
  if (paidOn && !DATE_RE.test(paidOn)) return { ok: false, message: "Use a valid date." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_invoice_paid", {
    p_invoice_id: invoiceId,
    p_method: String(fd.get("method") ?? "").trim().slice(0, 60) || null,
    p_reference: String(fd.get("reference") ?? "").trim().slice(0, 120) || null,
    p_paid_on: paidOn || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/manage/invoices");
  revalidatePath("/manage/commission");
  refreshPublic(); // lifts any booking pause straight away
  return { ok: true, message: "Marked as paid." };
}

export async function voidInvoiceAction(invoiceId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  uuid(invoiceId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_platform_invoice", {
    p_invoice_id: invoiceId, p_note: String(fd.get("note") ?? "").trim().slice(0, 500) || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/manage/invoices");
  refreshPublic();
  return { ok: true, message: "Invoice cancelled. Its bookings will be included next time you create invoices." };
}
