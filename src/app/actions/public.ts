"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AD_COOKIE } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { bookingCookieName, bookingCookieOptions, REF_RE, TOKEN_RE, TRACKED_COOKIE } from "@/lib/booking-link";
import { EXTENSION, sniffFileType } from "@/lib/file-check";
import { formatDay, formatTHB, guestsLabel } from "@/lib/format";
import { notifyBooking, notifyOperatorEnquiry } from "@/lib/notify";
import { AlreadyPaidError, reconcileCardBooking, startCardCheckout } from "@/lib/payments";
import { attemptWait, clientIp, recordAttempt, waitMessage } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import type { ActionState, CustomerBookingView } from "@/lib/types";
import { bookingSchema, enquirySchema, firstError, formToObject, paymentReportSchema } from "@/lib/validation";

// Links in emails and Stripe redirects always use the configured site address,
// never the request's Host header (which a client can influence).
const SITE = siteConfig.url.replace(/\/+$/, "");

/** The customer's booking page. Their private code stays out of the address when ad scripts could read it there. */
async function bookingPath(reference: string, token: string, flag?: string) {
  const jar = await cookies();
  jar.set(bookingCookieName(reference), token, bookingCookieOptions(reference));
  const q = [jar.has(TRACKED_COOKIE) ? "" : `t=${token}`, flag ?? ""].filter(Boolean).join("&");
  return `/b/${reference}${q ? `?${q}` : ""}`;
}

/** Customer books: reserves the spots, then sends them to Stripe (card) or the PromptPay page. */
export async function createBookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = bookingSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;

  const ip = await clientIp();
  const wait = await attemptWait("booking", v.email, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "bookings in a short time") };
  await recordAttempt("booking", v.email, ip, true);

  // create_booking is server-only (browsers can't call it directly), so use the service client.
  const service = createServiceClient();

  // Did this customer arrive through one of our ads for this operator (last 30 days)?
  let source: "direct" | "ads" = "direct";
  let campaign: string | null = null;
  const adCookie = (await cookies()).get(AD_COOKIE)?.value;
  if (adCookie) {
    const [adSlug, adCampaign] = adCookie.split("|");
    const { data: tourOp } = await service.from("tours").select("operator:operator_id(slug)").eq("id", v.tour_id)
      .maybeSingle<{ operator: { slug: string } | null }>();
    if (tourOp?.operator?.slug && tourOp.operator.slug === adSlug) {
      source = "ads";
      campaign = (adCampaign ?? "").slice(0, 60) || null;
    }
  }

  const { data, error } = await service
    .rpc("create_booking", {
      p_tour_id: v.tour_id, p_date: v.date, p_adults: v.adults, p_children: v.children, p_method: v.method,
      p_name: v.name, p_email: v.email, p_phone: v.phone, p_country: v.country, p_pickup: v.pickup, p_notes: v.notes,
      p_source: source, p_source_detail: campaign,
    })
    .single<{ booking_id: string; reference: string; access_token: string; total_thb: number }>();
  if (error || !data) {
    // Business-rule messages (sold out, group size…) are safe to show; anything else gets a generic message.
    const friendly = error && ["P0001", "P0002", "22023"].includes(error.code ?? "") ? error.message : null;
    if (error && !friendly) console.error("create_booking", error.code);
    return { ok: false, message: friendly ?? "Could not create your booking. Please try again." };
  }

  const { data: ctx } = await service
    .from("bookings")
    .select("operator_id, tour_title, operator:operator_id(slug, name)")
    .eq("id", data.booking_id)
    .single<{ operator_id: string; tour_title: string; operator: { slug: string; name: string } }>();
  if (!ctx) return { ok: false, message: "Booking created but could not continue. Please contact the operator." };

  const receiptUrl = `${SITE}/b/${data.reference}?t=${data.access_token}`;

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
        totalThb: Number(data.total_thb), customerEmail: v.email, baseUrl: SITE,
      });
    } catch (err) {
      console.error("startCardCheckout failed", data.reference, err instanceof Error ? err.message : "unknown");
      redirect(await bookingPath(data.reference, data.access_token, "checkout_error=1"));
    }
    redirect(checkoutUrl);
  }
  redirect(await bookingPath(data.reference, data.access_token, "new=1"));
}

/** Customer returns from a cancelled/failed Stripe page and tries again (within the hold). */
export async function retryCardPaymentAction(fd: FormData) {
  const reference = String(fd.get("reference") ?? "");
  const token = String(fd.get("token") ?? "");
  if (!REF_RE.test(reference) || !TOKEN_RE.test(token)) redirect("/");
  const page = (flag?: string) => bookingPath(reference, token, flag);

  const ip = await clientIp();
  if ((await attemptWait("checkout_retry", reference, ip)) > 0) redirect(await page("checkout_error=1"));
  await recordAttempt("checkout_retry", reference, ip, true);

  const supabase = createPublicClient();
  const { data } = await supabase.rpc("get_booking_for_customer", { p_reference: reference, p_token: token });
  const b = data as CustomerBookingView | null;
  if (!b || b.status !== "pending_payment" || b.payment_method !== "card") redirect(await page());

  // This page may be an old tab: ask Stripe first whether the booking has been paid in the meantime.
  const now = await reconcileCardBooking({
    id: b.id, operator_id: b.operator.id, stripe_session_id: b.stripe_session_id, status: b.status, payment_method: b.payment_method,
  });
  if (now !== "pending_payment") redirect(await page("paid=1"));

  let url: string;
  try {
    url = await startCardCheckout({
      bookingId: b.id, reference: b.reference, token, operatorId: b.operator.id, operatorSlug: b.operator.slug,
      operatorName: b.operator.name, tourTitle: b.tour_title, tourDate: formatDay(b.tour_date), adults: b.adults,
      children: b.children, totalThb: Number(b.total_thb), customerEmail: b.customer_email, baseUrl: SITE,
      existingSessionId: b.stripe_session_id,
    });
  } catch (err) {
    if (err instanceof AlreadyPaidError) redirect(await page("paid=1")); // Stripe is still finishing that payment
    console.error("retryCardPayment failed", reference, err instanceof Error ? err.message : "unknown");
    redirect(await page("checkout_error=1"));
  }
  redirect(url);
}

export async function reportPromptPayAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = paymentReportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;

  const ip = await clientIp();
  const wait = await attemptWait("payment_report", v.reference, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "attempts") };
  await recordAttempt("payment_report", v.reference, ip, true);

  const supabase = createPublicClient();
  const { data } = await supabase.rpc("get_booking_for_customer", { p_reference: v.reference, p_token: v.token });
  const b = data as CustomerBookingView | null;
  if (!b) return { ok: false, message: "Booking not found." };

  const service = createServiceClient();
  let evidencePath: string | null = null;
  const file = fd.get("evidence");
  if (file instanceof File && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) return { ok: false, message: "File is too large (max 5 MB)." };
    const realType = await sniffFileType(file); // check the actual bytes, not the declared type
    if (!realType) return { ok: false, message: "Please upload a JPG, PNG, WebP or PDF." };
    evidencePath = `${b.id}/${crypto.randomUUID()}.${EXTENSION[realType]}`;
    const { error: upErr } = await service.storage.from("payment-evidence").upload(evidencePath, file, { contentType: realType });
    if (upErr) return { ok: false, message: "Could not upload the slip. You can submit without it." };
  }

  // Token was checked above; the function checks it again.
  const { error } = await service.rpc("report_promptpay_payment", {
    p_reference: v.reference, p_token: v.token, p_customer_reference: v.customer_reference, p_note: v.note, p_evidence_path: evidencePath,
  });
  if (error) {
    const friendly = ["P0001", "P0002", "22023"].includes(error.code ?? "") ? error.message : "Could not record your payment. Please try again.";
    return { ok: false, message: friendly };
  }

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
  if (v.website) return { ok: true, message: "Thanks — we'll be in touch." }; // honeypot

  const ip = await clientIp();
  const wait = await attemptWait("enquiry", v.email ?? v.phone ?? "unknown", ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "messages") };
  await recordAttempt("enquiry", v.email ?? v.phone ?? "unknown", ip, true);

  // Enquiries are written by the server only (browsers can't insert directly).
  const service = createServiceClient();
  if (v.operator_id) {
    const { data: op } = await service.from("operators").select("id").eq("id", v.operator_id).eq("status", "active").maybeSingle();
    if (!op) return { ok: false, message: "Sorry, your message could not be sent. Please try again in a few minutes." };
  }
  const { error } = await service.from("enquiries").insert({
    operator_id: v.operator_id, name: v.name, email: v.email, phone: v.phone, message: v.message, status: "new",
  });
  if (error) return { ok: false, message: "Sorry, your message could not be sent. Please try again in a few minutes." };
  await notifyOperatorEnquiry(v.operator_id, `${v.name} (${v.email ?? v.phone})`, v.message);
  return { ok: true, message: "Thanks — we'll get back to you soon." };
}
