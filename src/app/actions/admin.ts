"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { dbErrorMessage } from "@/lib/format";
import { normalizePromptPayId } from "@/lib/promptpay";
import {
  animalSchema,
  breederPrivateSchema,
  breederSchema,
  categorySchema,
  firstError,
  formToObject,
  speciesSchema,
} from "@/lib/validation";
import type { ActionState, OrderStatus, PromptPayIdType } from "@/lib/types";

// Every action re-checks the admin role server-side; RLS and the database
// functions enforce it a third time.

function revalidateStorefront() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Animals
// ---------------------------------------------------------------------------
const ANIMAL_BOOLS = ["captive_bred", "origin_verified", "show_after_sale", "is_featured"];

export async function saveAnimalAction(animalId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = animalSchema.safeParse(formToObject(fd, ANIMAL_BOOLS));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();

  if (!animalId) {
    // New listings always start pending; approval happens on the edit page.
    const { data, error } = await supabase
      .from("animals")
      .insert({ ...v, status: "pending_approval" })
      .select("id")
      .single();
    if (error) return { ok: false, message: dbErrorMessage(error) };
    revalidatePath("/admin/animals");
    redirect(`/admin/animals/${data.id}?created=1`);
  }

  // reserved/sold are controlled by the order system; don't overwrite them from the form.
  const { data: current } = await supabase.from("animals").select("status").eq("id", animalId).single();
  const update: Record<string, unknown> = { ...v };
  if (current && ["reserved", "sold"].includes(current.status) && current.status !== v.status) {
    return { ok: false, message: "Reserved/sold status is managed through the order. Cancel or refund the order instead." };
  }
  if (current && ["reserved", "sold"].includes(current.status)) delete update.status;

  const { error } = await supabase.from("animals").update(update).eq("id", animalId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/admin/animals");
  revalidateStorefront();
  return { ok: true, message: "Listing saved." };
}

export async function approveAnimalAction(animalId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("animals").update({ status: "available" }).eq("id", animalId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidateStorefront();
  return { ok: true, message: "Approved — the listing is now live." };
}

export async function deleteAnimalAction(animalId: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { data: animal } = await supabase.from("animals").select("status").eq("id", animalId).single();
  if (animal && ["reserved", "sold"].includes(animal.status)) {
    // Keep the record for order history; just hide it.
    await supabase.from("animals").update({ show_after_sale: false }).eq("id", animalId);
    redirect(`/admin/animals/${animalId}?notice=kept`);
  }
  const { data: imgs } = await supabase.from("animal_images").select("storage_path").eq("animal_id", animalId);
  const { error } = await supabase.from("animals").delete().eq("id", animalId);
  if (error) {
    redirect(`/admin/animals/${animalId}?notice=delete-failed`);
  }
  if (imgs?.length) await supabase.storage.from("animal-images").remove(imgs.map((i) => i.storage_path));
  revalidateStorefront();
  redirect("/admin/animals?deleted=1");
}

export async function addAnimalImageAction(animalId: string, path: string, width: number, height: number, alt: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { count } = await supabase.from("animal_images").select("id", { count: "exact", head: true }).eq("animal_id", animalId);
  const { error } = await supabase.from("animal_images").insert({
    animal_id: animalId, storage_path: path, width, height, alt_text: alt || null, sort_order: count ?? 0,
  });
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/admin/animals/${animalId}`);
  revalidateStorefront();
}

export async function deleteAnimalImageAction(imageId: string, animalId: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("animal_images").select("storage_path").eq("id", imageId).single();
  await supabase.from("animal_images").delete().eq("id", imageId);
  if (data?.storage_path) await supabase.storage.from("animal-images").remove([data.storage_path]);
  revalidatePath(`/admin/animals/${animalId}`);
  revalidateStorefront();
}

export async function makeCoverImageAction(imageId: string, animalId: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { data: imgs } = await supabase.from("animal_images").select("id").eq("animal_id", animalId).order("sort_order");
  const ordered = [imageId, ...(imgs ?? []).map((i) => i.id).filter((id) => id !== imageId)];
  await Promise.all(ordered.map((id, i) => supabase.from("animal_images").update({ sort_order: i }).eq("id", id)));
  revalidatePath(`/admin/animals/${animalId}`);
  revalidateStorefront();
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export async function addDocumentAction(input: {
  breederId: string; animalId: string | null; docType: string; title: string; path: string;
}) {
  const { user } = await assertAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    breeder_id: input.breederId, animal_id: input.animalId, doc_type: input.docType,
    title: input.title, storage_path: input.path, status: "submitted", uploaded_by: user.id,
  });
  if (error) throw new Error(dbErrorMessage(error));
  if (input.animalId) {
    await supabase.from("animals").update({ documentation_status: "submitted" })
      .eq("id", input.animalId).eq("documentation_status", "not_submitted");
    revalidatePath(`/admin/animals/${input.animalId}`);
  }
  revalidatePath(`/admin/breeders/${input.breederId}`);
}

export async function reviewDocumentAction(docId: string, status: "verified" | "rejected", fd: FormData) {
  const { user } = await assertAdmin();
  const supabase = await createClient();
  const notes = String(fd.get("reviewer_notes") ?? "").trim() || null;
  const { data: doc } = await supabase.from("documents")
    .update({ status, reviewer_notes: notes, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq("id", docId).select("animal_id, breeder_id").single();
  if (doc?.animal_id) revalidatePath(`/admin/animals/${doc.animal_id}`);
  if (doc?.breeder_id) revalidatePath(`/admin/breeders/${doc.breeder_id}`);
}

export async function documentUrlAction(path: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("documents").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Breeders
// ---------------------------------------------------------------------------
const BREEDER_BOOLS = ["is_featured"];

export async function saveBreederAction(breederId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = breederSchema.safeParse(formToObject(fd, BREEDER_BOOLS));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const supabase = await createClient();

  if (!breederId) {
    const { data, error } = await supabase.from("breeders").insert(parsed.data).select("id").single();
    if (error) return { ok: false, message: dbErrorMessage(error) };
    redirect(`/admin/breeders/${data.id}?created=1`);
  }
  const { error } = await supabase.from("breeders").update(parsed.data).eq("id", breederId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/admin/breeders");
  revalidateStorefront();
  return { ok: true, message: "Breeder profile saved." };
}

export async function saveBreederPrivateAction(breederId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = breederPrivateSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  if (Boolean(v.promptpay_id) !== Boolean(v.promptpay_id_type)) {
    return { ok: false, message: "Enter both the PromptPay type and ID, or leave both empty." };
  }
  if (v.promptpay_id && v.promptpay_id_type) {
    try {
      normalizePromptPayId(v.promptpay_id_type as PromptPayIdType, v.promptpay_id);
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.from("breeder_private").update(v).eq("breeder_id", breederId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`/admin/breeders/${breederId}`);
  return { ok: true, message: "Payment & commission settings saved. New orders use the new commission rate." };
}

export async function setBreederLogoAction(breederId: string, path: string) {
  await assertAdmin();
  const supabase = await createClient();
  await supabase.from("breeders").update({ logo_path: path }).eq("id", breederId);
  revalidatePath(`/admin/breeders/${breederId}`);
  revalidateStorefront();
}

/** Invite a breeder login by email (Supabase sends the invite). */
export async function inviteBreederUserAction(breederId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  const service = createServiceClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await service.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${site}/auth/callback`,
  });
  if (error || !data.user) return { ok: false, message: error?.message ?? "Could not invite user." };
  const { error: pErr } = await service
    .from("profiles")
    .upsert({ id: data.user.id, role: "breeder", breeder_id: breederId });
  if (pErr) return { ok: false, message: pErr.message };
  return { ok: true, message: `Invitation sent to ${email}.` };
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------
export async function confirmPaymentAction(orderId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  if (fd.get("verified") !== "on") {
    return { ok: false, message: "Tick the box to confirm you have verified the money was received." };
  }
  const amount = Number(fd.get("received_amount"));
  const note = String(fd.get("note") ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_payment", { p_order_id: orderId, p_received_amount: amount, p_note: note });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
  revalidateStorefront();
  return { ok: true, message: "Payment confirmed. Animal marked sold and commission recorded." };
}

export async function setOrderStatusAction(orderId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const status = String(fd.get("status")) as OrderStatus;
  const note = String(fd.get("note") ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: status, p_note: note });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
  revalidateStorefront();
  return { ok: true, message: "Order updated." };
}

export async function saveOrderNotesAction(orderId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("orders")
    .update({ admin_notes: String(fd.get("admin_notes") ?? "").trim() || null }).eq("id", orderId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  return { ok: true, message: "Notes saved." };
}

export async function evidenceUrlAction(path: string) {
  await assertAdmin();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("payment-evidence").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Commissions
// ---------------------------------------------------------------------------
export async function recordCommissionPaymentAction(breederId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const ids = fd.getAll("commission_id").map(String);
  if (ids.length === 0) return { ok: false, message: "Select at least one commission." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_commission_payment", {
    p_breeder_id: breederId,
    p_commission_ids: ids,
    p_method: String(fd.get("method") ?? "").trim() || null,
    p_reference: String(fd.get("reference") ?? "").trim() || null,
    p_notes: String(fd.get("notes") ?? "").trim() || null,
    p_paid_on: String(fd.get("paid_on") ?? "") || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/commissions");
  revalidatePath("/admin");
  return { ok: true, message: `Commission payment recorded for ${ids.length} sale${ids.length > 1 ? "s" : ""}.` };
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------
export async function saveCategoryAction(categoryId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = categorySchema.safeParse(formToObject(fd, ["is_active"]));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const supabase = await createClient();
  const { error } = categoryId
    ? await supabase.from("categories").update(parsed.data).eq("id", categoryId)
    : await supabase.from("categories").insert(parsed.data);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/admin/catalogue");
  revalidateStorefront();
  return { ok: true, message: categoryId ? "Category saved." : "Category added." };
}

export async function saveSpeciesAction(speciesId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = speciesSchema.safeParse(formToObject(fd, ["requires_permit", "is_active"]));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  if (parsed.data.eligibility === "eligible" && !parsed.data.eligibility_notes) {
    return { ok: false, message: "Add eligibility notes (legal basis / permits checked) before marking a species eligible." };
  }
  const supabase = await createClient();
  const { error } = speciesId
    ? await supabase.from("species").update(parsed.data).eq("id", speciesId)
    : await supabase.from("species").insert(parsed.data);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/admin/catalogue");
  revalidateStorefront();
  return { ok: true, message: speciesId ? "Species saved." : "Species added (under review until marked eligible)." };
}

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------
export async function markEnquiryHandledAction(id: string) {
  await assertAdmin();
  const supabase = await createClient();
  await supabase.from("enquiries").update({ status: "handled" }).eq("id", id);
  revalidatePath("/admin/enquiries");
  revalidatePath("/admin");
}
