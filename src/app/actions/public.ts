"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { notifyAdmin, sendOrderConfirmation } from "@/lib/notify";
import { enquirySchema, firstError, formToObject, orderSchema, paymentReportSchema } from "@/lib/validation";
import { formatTHB } from "@/lib/format";
import type { ActionState, CustomerOrderView } from "@/lib/types";

async function baseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : siteConfig.url;
}

/** Customer starts a purchase: creates the order (atomically reserves the
 *  animal) and sends them to their private order page with payment details. */
export async function createOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = orderSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_order", {
      p_animal_id: v.animal_id,
      p_name: v.name,
      p_phone: v.phone,
      p_email: v.email,
      p_notes: v.notes,
    })
    .single<{ reference: string; access_token: string }>();

  if (error || !data) return { ok: false, message: error?.message ?? "Could not create your order. Please try again." };

  const url = `${await baseUrl()}/orders/${data.reference}?t=${data.access_token}`;
  const summary = String(formData.get("summary") ?? "");

  await Promise.all([
    notifyAdmin(`New order ${data.reference}`, [
      `Order: ${data.reference}`,
      summary,
      `Customer: ${v.name} · ${v.phone}${v.email ? ` · ${v.email}` : ""}`,
      v.notes ? `Notes: ${v.notes}` : "",
      `Review in the admin dashboard: ${await baseUrl()}/admin/orders`,
    ]),
    sendOrderConfirmation(v.email, data.reference, url, summary),
  ]);

  redirect(`/orders/${data.reference}?t=${data.access_token}&new=1`);
}

/** Customer reports payment. Evidence is stored privately and never marks the
 *  order as paid — a breeder/admin verifies receipt manually. */
export async function reportPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = paymentReportSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: order } = await supabase.rpc("get_order_for_customer", { p_reference: v.reference, p_token: v.token });
  const o = order as CustomerOrderView | null;
  if (!o) return { ok: false, message: "Order not found." };

  let evidencePath: string | null = null;
  const file = formData.get("evidence");
  if (file instanceof File && file.size > 0) {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) return { ok: false, message: "Please upload a JPG, PNG, WebP or PDF." };
    if (file.size > 5 * 1024 * 1024) return { ok: false, message: "File is too large (max 5 MB)." };
    const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
    evidencePath = `${o.id}/${crypto.randomUUID()}.${ext}`;
    const service = createServiceClient();
    const { error: upErr } = await service.storage
      .from("payment-evidence")
      .upload(evidencePath, file, { contentType: file.type, upsert: false });
    if (upErr) return { ok: false, message: "Could not upload your screenshot. You can still submit without it." };
  }

  const { error } = await supabase.rpc("report_payment", {
    p_reference: v.reference,
    p_token: v.token,
    p_customer_reference: v.customer_reference,
    p_note: v.note,
    p_evidence_path: evidencePath,
  });
  if (error) return { ok: false, message: error.message };

  await notifyAdmin(`Payment reported for ${o.reference}`, [
    `Order ${o.reference} — ${formatTHB(o.total_thb)}`,
    `Customer: ${o.customer_name}`,
    v.customer_reference ? `Transfer ref: ${v.customer_reference}` : "",
    "Verify receipt with the breeder before confirming.",
  ]);

  return { ok: true, message: "Thank you — we've let the breeder know. You'll be contacted once payment is verified." };
}

export async function submitEnquiryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = enquirySchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  if (v.website) return { ok: true, message: "Thanks! We'll be in touch soon." }; // bot

  const supabase = await createClient();
  const { error } = await supabase.from("enquiries").insert({
    name: v.name,
    phone: v.phone,
    email: v.email,
    message: v.message,
    animal_id: v.animal_id,
  });
  if (error) return { ok: false, message: "Sorry, we couldn't send your message. Please try WhatsApp instead." };

  await notifyAdmin("New enquiry", [`From: ${v.name} · ${v.phone ?? ""} ${v.email ?? ""}`, "", v.message]);
  return { ok: true, message: "Thanks! We'll be in touch soon — usually the same day." };
}
