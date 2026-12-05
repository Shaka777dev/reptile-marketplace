import "server-only";
import { siteConfig } from "@/config/site";

/**
 * Optional email notifications via Resend's HTTP API (no SDK dependency).
 * If RESEND_API_KEY is not set, notifications are skipped silently and the
 * admin dashboard remains the source of truth.
 */
async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_FROM_EMAIL;
  if (!key || !from || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
    });
  } catch (err) {
    console.error("Email notification failed", err);
  }
}

export async function notifyAdmin(subject: string, lines: string[]) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;
  await sendEmail(to, `[${siteConfig.name}] ${subject}`, lines.join("\n"));
}

export async function sendOrderConfirmation(email: string | null, reference: string, orderUrl: string, summary: string) {
  if (!email) return;
  await sendEmail(
    email,
    `Your ${siteConfig.name} order ${reference}`,
    [
      `Thank you — we've received your order.`,
      ``,
      `Order reference: ${reference}`,
      summary,
      ``,
      `View your order, payment instructions and status here (keep this link private):`,
      orderUrl,
      ``,
      `Payment is only confirmed once the breeder or our team has verified receipt.`,
    ].join("\n"),
  );
}
