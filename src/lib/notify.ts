import "server-only";
import { siteConfig } from "@/config/site";
import { createServiceClient } from "./supabase/admin";

/**
 * Email notifications. Sends through SMTP (e.g. Gmail with an app password)
 * when SMTP_* is set, otherwise Resend if RESEND_API_KEY is set, otherwise
 * skips (the dashboards remain the source of truth).
 */
type Mailer = { sendMail: (m: Record<string, unknown>) => Promise<unknown> };
let smtp: Mailer | null = null;

async function getSmtp(): Promise<Mailer | null> {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  if (!smtp) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mod: any = await import("nodemailer");
    const createTransport = mod.createTransport ?? mod.default?.createTransport;
    const port = Number(process.env.SMTP_PORT || 465);
    smtp = createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  }
  return smtp;
}

async function sendEmail(to: string | null | undefined, subject: string, text: string, replyTo?: string | null) {
  if (!to) return;
  const cleanSubject = subject.replace(/[\r\n]+/g, " ").slice(0, 200);
  const from = process.env.NOTIFY_FROM_EMAIL || (process.env.SMTP_USER ? `${siteConfig.name} <${process.env.SMTP_USER}>` : "");
  try {
    const mailer = await getSmtp();
    if (mailer) {
      await mailer.sendMail({ from, to, subject: cleanSubject, text, ...(replyTo ? { replyTo } : {}) });
      return;
    }
    const key = process.env.RESEND_API_KEY;
    if (!key || !from) return;
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: cleanSubject, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
  } catch (err) {
    console.error("email failed", err instanceof Error ? err.message : "unknown");
  }
}

async function operatorEmail(operatorId: string | null) {
  if (!operatorId) return null;
  const service = createServiceClient();
  const [{ data: priv }, { data: op }] = await Promise.all([
    service.from("operator_private").select("private_email").eq("operator_id", operatorId).maybeSingle(),
    service.from("operators").select("public_email").eq("id", operatorId).maybeSingle(),
  ]);
  return priv?.private_email || op?.public_email || null;
}

export async function notifyBooking(input: {
  operatorId: string;
  kind: "created" | "payment_reported" | "confirmed";
  reference: string;
  receiptUrl: string | null;
  customerEmail: string | null;
  customerName: string;
  operatorName: string;
  summary: string;
  method: "card" | "promptpay";
}) {
  const opEmail = await operatorEmail(input.operatorId);
  const admin = process.env.ADMIN_NOTIFY_EMAIL;

  if (input.kind === "created") {
    // Card bookings only email once paid; PromptPay customers get their payment link now.
    if (input.method === "promptpay") {
      await sendEmail(input.customerEmail, `Your booking ${input.reference} with ${input.operatorName} — payment details`, [
        `Hi ${input.customerName},`, "", `Thanks for booking with ${input.operatorName}.`, input.summary, "",
        "Your spot is held for 24 hours. Pay by PromptPay and confirm here:", input.receiptUrl ?? "", "",
        "Your booking is confirmed once the operator has received your payment.",
      ].join("\n"), opEmail);
      await sendEmail(opEmail, `New booking ${input.reference} (awaiting PromptPay)`, `${input.customerName}\n${input.summary}`);
    }
    return;
  }
  if (input.kind === "payment_reported") {
    await sendEmail(opEmail, `Payment reported for ${input.reference} — please check your account`,
      `${input.customerName} says they have paid by PromptPay.\n${input.summary}\n\nConfirm it in your dashboard: ${siteConfig.url}/manage/bookings`);
    await sendEmail(admin, `[${siteConfig.name}] Payment reported ${input.reference}`, `${input.operatorName}\n${input.summary}`);
    return;
  }
  // confirmed
  await sendEmail(input.customerEmail, `Booking confirmed: ${input.reference} with ${input.operatorName}`, [
    `Hi ${input.customerName},`, "", `Your booking with ${input.operatorName} is confirmed.`, input.summary, "",
    ...(input.receiptUrl ? ["Your booking page:", input.receiptUrl, ""] : []),
    "Questions? Just reply to this email to reach the operator.", "", "Have a great trip!",
  ].join("\n"), opEmail);
  await sendEmail(opEmail, `Confirmed booking ${input.reference}`, `${input.customerName}\n${input.summary}\n\n${siteConfig.url}/manage/bookings`);
  await sendEmail(admin, `[${siteConfig.name}] Confirmed ${input.reference} (${input.operatorName})`, input.summary);
}

export async function notifyOperatorEnquiry(operatorId: string | null, from: string, message: string) {
  const to = operatorId ? await operatorEmail(operatorId) : process.env.ADMIN_NOTIFY_EMAIL;
  await sendEmail(to, `New enquiry from ${from}`, message);
}

/** Sends the "booking confirmed" emails for a booking that just became confirmed. */
export async function sendBookingConfirmation(bookingId: string) {
  const service = createServiceClient();
  const { data: b } = await service
    .from("bookings")
    .select("reference, tour_title, tour_date, adults, children, total_thb, customer_name, customer_email, pickup_location, payment_method, operator_id, operator:operator_id(name, contact_phone, whatsapp, line_id), tour:tour_id(meeting_point, duration_text, what_to_bring)")
    .eq("id", bookingId)
    .single<{
      reference: string; tour_title: string; tour_date: string; adults: number; children: number; total_thb: number;
      customer_name: string; customer_email: string; pickup_location: string | null; payment_method: "card" | "promptpay"; operator_id: string;
      operator: { name: string; contact_phone: string | null; whatsapp: string | null; line_id: string | null };
      tour: { meeting_point: string | null; duration_text: string | null; what_to_bring: string | null } | null;
    }>();
  if (!b) return;
  const [y, m, d] = b.tour_date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const guests = `${b.adults} adult${b.adults === 1 ? "" : "s"}${b.children ? `, ${b.children} child${b.children === 1 ? "" : "ren"}` : ""}`;
  const summary = [
    `Tour: ${b.tour_title}`, `Date: ${day}`, `Guests: ${guests}`, `Paid: ฿${Number(b.total_thb).toLocaleString("en-US")}`,
    b.tour?.duration_text ? `Time: ${b.tour.duration_text}` : "",
    b.tour?.meeting_point ? `Meeting point: ${b.tour.meeting_point}` : "",
    b.pickup_location ? `Your pickup / hotel: ${b.pickup_location}` : "",
    b.tour?.what_to_bring ? `Bring: ${b.tour.what_to_bring.replace(/\n/g, ", ")}` : "",
    b.operator.contact_phone || b.operator.whatsapp ? `Operator phone: ${b.operator.contact_phone || b.operator.whatsapp}` : "",
    b.operator.line_id ? `Operator LINE: ${b.operator.line_id}` : "",
  ].filter(Boolean).join("\n");
  await notifyBooking({
    operatorId: b.operator_id, kind: "confirmed", reference: b.reference, receiptUrl: null,
    customerEmail: b.customer_email, customerName: b.customer_name, operatorName: b.operator.name, summary, method: b.payment_method,
  });
}

/** New operator application: tell the admin, and confirm receipt to the applicant. */
export async function notifyNewApplication(input: { applicationId: string; businessName: string; contactName: string; email: string; location: string | null }) {
  await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, `[${siteConfig.name}] New operator application: ${input.businessName}`, [
    `${input.contactName} applied for ${input.businessName}${input.location ? ` (${input.location})` : ""}.`,
    "", `Review it: ${siteConfig.url}/manage/applications/${input.applicationId}`,
  ].join("\n"));
  await sendEmail(input.email, `We received your application: ${siteConfig.name}`, [
    `Hi ${input.contactName},`, "",
    `Thanks for applying to ${siteConfig.name} for ${input.businessName}.`,
    "We'll check your licence and get back to you within 2 working days.",
    "Once approved, you'll get an email with a link to set your password.", "",
    "If you didn't apply, you can ignore this email.",
  ].join("\n"));
}

/** Application declined (only sent if the admin chooses to). */
export async function notifyApplicationRejected(email: string, contactName: string, reason: string | null) {
  await sendEmail(email, `Your application to ${siteConfig.name}`, [
    `Hi ${contactName},`, "",
    `Thanks for your interest in ${siteConfig.name}. Unfortunately we can't approve your application at the moment.`,
    ...(reason ? ["", reason] : []), "",
    "You're welcome to reply to this email if you have questions.",
  ].join("\n"));
}

/** An operator marked a paid booking as refunded: the admin checks it before the fee comes off. */
export async function notifyRefundClaim(bookingId: string) {
  const { data: b } = await createServiceClient()
    .from("bookings").select("reference, tour_title, total_thb, operator:operator_id(name), commission:commissions(refund_note)")
    .eq("id", bookingId)
    .maybeSingle<{ reference: string; tour_title: string; total_thb: number; operator: { name: string } | null; commission: { refund_note: string | null } | { refund_note: string | null }[] | null }>();
  if (!b) return;
  const fee = Array.isArray(b.commission) ? b.commission[0] : b.commission;
  await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, `[${siteConfig.name}] Refund to check: ${b.reference}`, [
    `${b.operator?.name ?? "An operator"} marked ${b.reference} (${b.tour_title}, ฿${Number(b.total_thb).toLocaleString("en-US")}) as refunded.`,
    `Their reference: ${fee?.refund_note ?? "none"}`, "",
    `Approve or reject it: ${siteConfig.url}/manage/commission`,
  ].join("\n"));
}
