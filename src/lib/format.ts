import type { BookingStatus, CommissionStatus, DocumentStatus, OperatorStatus, TourStatus, VerificationStatus } from "./types";

const thb = new Intl.NumberFormat("en-US", { style: "currency", currency: "THB", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
const thb2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "THB", currencyDisplay: "narrowSymbol", minimumFractionDigits: 2 });

export function formatTHB(v: number | string | null | undefined) {
  const n = Number(v ?? 0);
  return Number.isInteger(n) ? thb.format(n) : thb2.format(n);
}

export function formatMoney(amount: number | null | undefined, currency: string | null | undefined) {
  if (amount == null || !currency) return "";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

/** Dates stored as YYYY-MM-DD; render without timezone drift. */
export function formatDay(day: string | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) {
  if (!day) return "—";
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export function formatDateTime(v: string | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
}

export function isoDay(d: Date) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function bangkokToday() {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return isoDay(now);
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return isoDay(new Date(Date.UTC(y, m - 1, d + n)));
}

export function guestsLabel(adults: number, children: number) {
  return `${adults} adult${adults === 1 ? "" : "s"}${children ? `, ${children} child${children === 1 ? "" : "ren"}` : ""}`;
}

export const bookingStatusLabel: Record<BookingStatus, string> = {
  pending_payment: "Awaiting payment", payment_reported: "Payment reported", confirmed: "Confirmed",
  completed: "Completed", cancelled: "Cancelled", refunded: "Refunded", expired: "Expired",
};
export const tourStatusLabel: Record<TourStatus, string> = { draft: "Draft", active: "Live", archived: "Archived" };
export const operatorStatusLabel: Record<OperatorStatus, string> = { pending: "Pending", active: "Active", suspended: "Suspended" };
export const verificationLabel: Record<VerificationStatus, string> = { unverified: "Unverified", pending: "Verification pending", verified: "Verified", rejected: "Rejected" };
export const documentStatusLabel: Record<DocumentStatus, string> = { submitted: "Awaiting review", verified: "Verified", rejected: "Rejected" };
export const commissionStatusLabel: Record<CommissionStatus, string> = { outstanding: "Outstanding", paid: "Paid", void: "Void" };
export const weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function slugify(input: string) {
  return input.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function lines(text: string | null | undefined) {
  return (text ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
}

export function dbErrorMessage(err: { message?: string } | null | undefined, fallback = "Something went wrong. Please try again.") {
  if (!err?.message) return fallback;
  if (/row-level security|permission denied/i.test(err.message)) return "You don't have permission to do that.";
  if (/duplicate key/i.test(err.message)) return "That already exists — please use a different value.";
  return err.message;
}

/** Returns the URL only if it is a plain http(s) link; otherwise null (blocks javascript: etc.). */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Customer-facing line describing how they can pay this operator. */
export function paymentMethodsLine(o: { card: boolean; promptpay: boolean }): string {
  if (o.card && o.promptpay) return "Pay by card, Apple Pay, Google Pay or PromptPay";
  if (o.card) return "Pay by card, Apple Pay or Google Pay in your own currency";
  if (o.promptpay) return "Pay by PromptPay QR with any Thai banking app";
  return "Contact the operator to arrange payment";
}

export const invoiceStatusLabel: Record<"open" | "payment_reported" | "paid" | "void", string> = {
  open: "Awaiting payment", payment_reported: "Payment reported", paid: "Paid", void: "Cancelled",
};

/** "2026-12" → "December 2026" */
export function formatPeriod(period: string) {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
