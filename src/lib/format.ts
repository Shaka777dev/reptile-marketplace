import type {
  AnimalSex,
  AnimalStatus,
  CommissionStatus,
  DocumentStatus,
  OrderStatus,
  SpeciesEligibility,
  VerificationStatus,
} from "./types";

const thb = new Intl.NumberFormat("en-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 });
const thb2 = new Intl.NumberFormat("en-TH", { style: "currency", currency: "THB", minimumFractionDigits: 2 });

/** ฿12,500 (whole baht) or ฿1,250.50 when there are satang. */
export function formatTHB(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isInteger(n) ? thb.format(n) : thb2.format(n);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
  });
}

/** "9 months", "1 year 2 months" from a hatch date. */
export function ageFromHatch(hatch: string | null | undefined, fallback?: string | null) {
  if (!hatch) return fallback || "Unknown";
  const d = new Date(hatch);
  const now = new Date();
  let months = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (now.getDate() < d.getDate()) months -= 1;
  if (months < 1) return "Under 1 month";
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y) parts.push(`${y} year${y > 1 ? "s" : ""}`);
  if (m) parts.push(`${m} month${m > 1 ? "s" : ""}`);
  return parts.join(" ");
}

export const sexLabel: Record<AnimalSex, string> = { male: "Male", female: "Female", unknown: "Unsexed" };

export const animalStatusLabel: Record<AnimalStatus, string> = {
  pending_approval: "Pending approval",
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  unavailable: "Unavailable",
};

export const orderStatusLabel: Record<OrderStatus, string> = {
  new_enquiry: "New enquiry",
  awaiting_payment: "Awaiting payment",
  payment_reported: "Payment reported",
  payment_confirmed: "Payment confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const documentStatusLabel: Record<DocumentStatus, string> = {
  not_submitted: "Not submitted",
  submitted: "Submitted — awaiting review",
  verified: "Verified",
  rejected: "Rejected",
};

export const eligibilityLabel: Record<SpeciesEligibility, string> = {
  under_review: "Under review",
  eligible: "Eligible for sale",
  restricted: "Restricted",
  prohibited: "Prohibited",
};

export const verificationLabel: Record<VerificationStatus, string> = {
  unverified: "Unverified",
  pending: "Verification pending",
  verified: "Verified breeder",
  rejected: "Rejected",
};

export const commissionStatusLabel: Record<CommissionStatus, string> = {
  outstanding: "Outstanding",
  paid: "Paid",
  void: "Void",
};

export function animalTitle(a: { name: string | null; reference_code: string; morph?: string | null }) {
  return a.name?.trim() || a.reference_code;
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Human message from a Supabase/Postgres error. */
export function dbErrorMessage(err: { message?: string } | null | undefined, fallback = "Something went wrong. Please try again.") {
  if (!err?.message) return fallback;
  if (/row-level security|permission denied/i.test(err.message)) return "You don't have permission to do that.";
  if (/duplicate key/i.test(err.message)) return "That already exists — please use a different value.";
  return err.message;
}
