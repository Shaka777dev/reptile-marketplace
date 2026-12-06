"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { siteConfig } from "@/config/site";
import { formatDay, formatTHB, guestsLabel } from "@/lib/format";
import { notifyBooking, notifyOperatorEnquiry } from "@/lib/notify";
import { startCardCheckout } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, CustomerBookingView } from "@/lib/types";
import { bookingSchema, enquirySchema, firstError, formToObject, paymentReportSchema } from "@/lib/validation";

async function baseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : siteConfig.url;
}

/** Customer books: reserves the spots, then sends them to Stripe (card) or the PromptPay page. */
export async function createBookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = bookingSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_booking", {
      p_tour_id: v.tour_id, p_date: v.date, p_adults: v.adults, p_children: v.children, p_method: v.method,
      p_name: v.name, p_email: v.email, p_phone: v.phone, p_country: v.country, p_pickup: v.pickup, p_notes: v.notes,
    })
    .single<{ booking_id: string; reference: string; access_token: string; total_thb: number }>();
  if (error || !data) return { ok: false, message: error?.message ?? "Could not create your booking. Please try again." };

  const service = createServiceClient();
  const { data: ctx } = await service
    .from("bookings")
    .select("operator_id, tour_title, operator:operator_id(slug, name)")
    .eq("id", data.booking_id)
    .single<{ operator_id: string; tour_title: string; operator: { slug: string; name: string } }>();
  if (!ctx) return { ok: false, message: "Booking created but could not continue. Please contact the operator." };

  const site = await baseUrl();
  const receiptUrl = `${site}/b/${data.reference}?t=${data.access_token}`;

  await notifyBooking({
    operatorId: ctx.operator_id, kind: "created", reference: data.reference, receiptUrl,
    customerEmail: v.email, customerName: v.name, operatorName: ctx.operator.name,
    summary: `${ctx.tour_title} · ${formatDay(v.date)} · ${guestsLabel(v.adults, v.children)} · ${formatTHB(data.total_thb)}`,
    method: v.method,
  });

  if (v.method === "card") {
    let checkoutUrl: string;
    try {
      checkoutUrl = await startCardCheckout({
        bookingId: data.booking_id, reference: data.reference, token: data.access_token,
        operatorId: ctx.operator_id, operatorSlug: ctx.operator.slug, operatorName: ctx.operator.name,
        tourTitle: ctx.tour_title, tourDate: formatDay(v.date), adults: v.adults, children: v.children,
        totalThb: Number(data.total_thb), customerEmail: v.email, baseUrl: site,
      });
    } catch (err) {
      console.error("startCardCheckout", err);
      redirect(`/b/${data.reference}?t=${data.access_token}&checkout_error=1`);
    }
    redirect(checkoutUrl);
  }
  redirect(`/b/${data.reference}?t=${data.access_token}&new=1`);
}

/** Customer returns from a cancelled/failed Stripe page and tries again (within the hold). */
export async function retryCardPaymentAction(fd: FormData) {
  const reference = String(fd.get("reference") ?? "");
  const token = String(fd.get("token") ?? "");
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_booking_for_customer", { p_reference: reference, p_token: token });
  const b = data as CustomerBookingView | null;
  if (!b || b.status !== "pending_payment" || b.payment_method !== "card") redirect(`/b/${reference}?t=${token}`);
  let url: string;
  try {
    url = await startCardCheckout({
      bookingId: b.id, reference: b.reference, token, operatorId: b.operator.id, operatorSlug: b.operator.slug,
      operatorName: b.operator.name, tourTitle: b.tour_title, tourDate: formatDay(b.tour_date), adults: b.adults,
      children: b.children, totalThb: Number(b.total_thb), customerEmail: b.customer_email, baseUrl: await baseUrl(),
      existingSessionId: b.stripe_session_id,
    });
  } catch (err) {
    console.error("retryCardPayment", err);
    redirect(`/b/${reference}?t=${token}&checkout_error=1`);
  }
  redirect(url);
}

export async function reportPromptPayAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = paymentReportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_booking_for_customer", { p_reference: v.reference, p_token: v.token });
  const b = data as CustomerBookingView | null;
  if (!b) return { ok: false, message: "Booking not found." };

  let evidencePath: string | null = null;
  const file = fd.get("evidence");
  if (file instanceof File && file.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) return { ok: false, message: "Please upload a JPG, PNG, WebP or PDF." };
    if (file.size > 5 * 1024 * 1024) return { ok: false, message: "File is too large (max 5 MB)." };
    evidencePath = `${b.id}/${crypto.randomUUID()}.${file.type === "application/pdf" ? "pdf" : file.type.split("/")[1]}`;
    const { error: upErr } = await createServiceClient().storage.from("payment-evidence").upload(evidencePath, file, { contentType: file.type });
    if (upErr) return { ok: false, message: "Could not upload the slip. You can submit without it." };
  }

  const { error } = await supabase.rpc("report_promptpay_payment", {
    p_reference: v.reference, p_token: v.token, p_customer_reference: v.customer_reference, p_note: v.note, p_evidence_path: evidencePath,
  });
  if (error) return { ok: false, message: error.message };

  await notifyBooking({
    operatorId: b.operator.id, kind: "payment_reported", reference: b.reference, receiptUrl: null,
    customerEmail: null, customerName: b.customer_name, operatorName: b.operator.name,
    summary: `${b.tour_title} · ${formatDay(b.tour_date)} · ${formatTHB(b.total_thb)}`, method: "promptpay",
  });
  return { ok: true, message: "Thanks! The operator will check their account and confirm your booking by email." };
}

export async function submitEnquiryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = enquirySchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  if (v.website) return { ok: true, message: "Thanks — we'll be in touch." };
  const supabase = await createClient();
  const { error } = await supabase.from("enquiries").insert({
    operator_id: v.operator_id, name: v.name, email: v.email, phone: v.phone, message: v.message,
  });
  if (error) return { ok: false, message: "Sorry, your message could not be sent. Please try WhatsApp." };
  await notifyOperatorEnquiry(v.operator_id, `${v.name} (${v.email ?? v.phone})`, v.message);
  return { ok: true, message: "Thanks — we'll get back to you soon." };
}
