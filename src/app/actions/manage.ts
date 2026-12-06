"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------
export async function confirmManualPaymentAction(bookingId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  if (fd.get("verified") !== "on") return { ok: false, message: "Tick the box to confirm the money is in your account." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_manual_payment", {
    p_booking_id: bookingId,
    p_received_amount: Number(fd.get("received_amount")),
    p_note: String(fd.get("note") ?? "").trim() || null,
  });
  if (error) return { ok: false, message: error.message };
  await sendBookingConfirmation(bookingId);
  revalidatePath(`/manage/bookings/${bookingId}`);
  return { ok: true, message: "Payment confirmed — the customer has been emailed." };
}

export async function setBookingStatusAction(bookingId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertManager();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_booking_status", {
    p_booking_id: bookingId,
    p_status: String(fd.get("status")),
    p_note: String(fd.get("note") ?? "").trim() || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/manage/bookings/${bookingId}`);
  return { ok: true, message: "Booking updated." };
}

export async function checkCardPaymentAction(bookingId: string) {
  const m = await assertManager();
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
  const supabase = await createClient();
  const { error } = await supabase.from("bookings")
    .update({ operator_notes: String(fd.get("operator_notes") ?? "").trim() || null }).eq("id", bookingId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  return { ok: true, message: "Notes saved." };
}

export async function evidenceUrlAction(path: string) {
  await assertManager();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("payment-evidence").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Calendar: closed dates
// ---------------------------------------------------------------------------
export async function blockDateAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, operatorId);
  const from = String(fd.get("from") ?? "");
  const to = String(fd.get("to") ?? "") || from;
  const tourId = String(fd.get("tour_id") ?? "") || null;
  const reason = String(fd.get("reason") ?? "").trim() || null;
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
  const supabase = await createClient();
  await supabase.from("blocked_dates").delete().eq("id", blockId);
  revalidatePath("/manage/calendar");
}

// ---------------------------------------------------------------------------
// Tours
// ---------------------------------------------------------------------------
export async function saveTourAction(tourId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  const raw = formToObject(fd, [], ["operating_days"]);
  if (!m.isAdmin) raw.operator_id = m.operatorId;
  const parsed = tourSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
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
  const supabase = await createClient();
  await supabase.from("tours").update({ is_featured: featured }).eq("id", tourId);
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function deleteTourAction(tourId: string) {
  await assertManager();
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
  await assertManager();
  const supabase = await createClient();
  const { count } = await supabase.from("tour_images").select("id", { count: "exact", head: true }).eq("tour_id", tourId);
  const { error } = await supabase.from("tour_images").insert({ tour_id: tourId, storage_path: path, width, height, alt_text: alt || null, sort_order: count ?? 0 });
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function deleteTourImageAction(imageId: string, tourId: string) {
  await assertManager();
  const supabase = await createClient();
  const { data } = await supabase.from("tour_images").select("storage_path").eq("id", imageId).single();
  await supabase.from("tour_images").delete().eq("id", imageId);
  if (data?.storage_path) await supabase.storage.from("tour-images").remove([data.storage_path]);
  revalidatePath(`/manage/tours/${tourId}`);
  refreshPublic();
}

export async function makeCoverImageAction(imageId: string, tourId: string) {
  await assertManager();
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
  assertCanManage(m, operatorId);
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
  const parsed = operatorAdminSchema.safeParse(formToObject(fd, ["is_featured"]));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const rate = Number(fd.get("commission_rate"));
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { ok: false, message: "Commission must be between 0 and 100%." };
  const supabase = await createClient();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    supabase.from("operators").update(parsed.data).eq("id", operatorId),
    supabase.from("operator_private").update({ commission_rate: rate, admin_notes: String(fd.get("admin_notes") ?? "").trim() || null }).eq("operator_id", operatorId),
  ]);
  if (e1 || e2) return { ok: false, message: dbErrorMessage(e1 ?? e2) };
  refreshPublic();
  return { ok: true, message: "Saved. New bookings use the new commission rate." };
}

export async function savePaymentSettingsAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, operatorId);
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
  return { ok: true, message: "PromptPay settings saved." };
}

export async function saveStripeKeyAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const m = await assertManager();
  assertCanManage(m, operatorId);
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
    if (!webhook.startsWith("whsec_")) return { ok: false, message: "The webhook signing secret starts with whsec_." };
    update.stripe_webhook_secret_encrypted = encryptSecret(webhook);
  }
  if (!Object.keys(update).length) return { ok: false, message: "Paste a key to save." };
  // Encrypted columns are written with the service role after the permission check above.
  const { error } = await createServiceClient().from("operator_private").update(update).eq("operator_id", operatorId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`/manage/operators/${operatorId}`);
  return { ok: true, message: key ? `Stripe connected (${update.stripe_mode} mode). Card payments are now on.` : "Webhook secret saved." };
}

export async function removeStripeKeyAction(operatorId: string) {
  const m = await assertManager();
  assertCanManage(m, operatorId);
  await createServiceClient().from("operator_private")
    .update({ stripe_key_encrypted: null, stripe_key_hint: null, stripe_mode: null, stripe_webhook_secret_encrypted: null })
    .eq("operator_id", operatorId);
  revalidatePath(`/manage/operators/${operatorId}`);
}

export async function setOperatorImageAction(operatorId: string, field: "logo_path" | "cover_path", path: string) {
  const m = await assertManager();
  assertCanManage(m, operatorId);
  const supabase = await createClient();
  await supabase.from("operators").update({ [field]: path }).eq("id", operatorId);
  revalidatePath(`/manage/operators/${operatorId}`);
  refreshPublic();
}

export async function inviteOperatorUserAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  const service = createServiceClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await service.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/auth/callback` });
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
  assertCanManage(m, input.operatorId);
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    operator_id: input.operatorId, doc_type: input.docType, title: input.title, storage_path: input.path,
    expires_on: input.expiresOn, status: "submitted", uploaded_by: m.userId,
  });
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/manage/operators/${input.operatorId}`);
}

export async function reviewDocumentAction(docId: string, status: "verified" | "rejected", fd: FormData) {
  const m = await assertAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("documents")
    .update({ status, reviewer_notes: String(fd.get("reviewer_notes") ?? "").trim() || null, reviewed_by: m.userId, reviewed_at: new Date().toISOString() })
    .eq("id", docId).select("operator_id").single();
  if (data) revalidatePath(`/manage/operators/${data.operator_id}`);
}

export async function documentUrlAction(path: string) {
  await assertManager();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("operator-docs").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Commission
// ---------------------------------------------------------------------------
export async function recordCommissionPaymentAction(operatorId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const ids = fd.getAll("commission_id").map(String);
  if (!ids.length) return { ok: false, message: "Select at least one booking." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_commission_payment", {
    p_operator_id: operatorId, p_commission_ids: ids,
    p_method: String(fd.get("method") ?? "").trim() || null,
    p_reference: String(fd.get("reference") ?? "").trim() || null,
    p_notes: String(fd.get("notes") ?? "").trim() || null,
    p_paid_on: String(fd.get("paid_on") ?? "") || null,
    p_period: String(fd.get("period") ?? "").trim() || null,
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
  const supabase = await createClient();
  await supabase.from("enquiries").update({ status: "handled" }).eq("id", id);
  revalidatePath("/manage/enquiries");
}
