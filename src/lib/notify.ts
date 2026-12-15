import "server-only";
import { siteConfig } from "@/config/site";
import { createServiceClient } from "./supabase/admin";

/**
 * Email notifications through Resend's HTTP API (no SDK). If RESEND_API_KEY is
 * not set, emails are skipped and the dashboards remain the source of truth.
 */
async function sendEmail(to: string | null | undefined, subject: string, text: string, replyTo?: string | null) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_FROM_EMAIL;
  if (!key || !from || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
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
    .select("reference, tour_title, tour_date, adults, children, total_thb, customer_name, customer_email, pickup_location, payment_method, operator_id, operator:operator_id(name, contact_phone, whatsapp), tour:tour_id(meeting_point, duration_text, what_to_bring)")
    .eq("id", bookingId)
    .single<{
      reference: string; tour_title: string; tour_date: string; adults: number; children: number; total_thb: number;
      customer_name: string; customer_email: string; pickup_location: string | null; payment_method: "card" | "promptpay"; operator_id: string;
      operator: { name: string; contact_phone: string | null; whatsapp: string | null };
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
    b.operator.whatsapp || b.operator.contact_phone ? `Operator contact: ${b.operator.whatsapp || b.operator.contact_phone}` : "",
  ].filter(Boolean).join("\n");
  await notifyBooking({
    operatorId: b.operator_id, kind: "confirmed", reference: b.reference, receiptUrl: null,
    customerEmail: b.customer_email, customerName: b.customer_name, operatorName: b.operator.name, summary, method: b.payment_method,
  });
}
