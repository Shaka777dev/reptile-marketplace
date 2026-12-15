import { z } from "zod";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optEmail = z.string().trim().max(200).optional().transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().email().safeParse(v).success, "Please enter a valid email");
/** Only http(s) links (blocks javascript: and data: URLs). Adds https:// if missing. */
const optUrl = z.string().trim().max(200).optional()
  .transform((v) => (v ? (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`) : null))
  .refine((v) => {
    if (v === null) return true;
    try { const u = new URL(v); return (u.protocol === "https:" || u.protocol === "http:") && !!u.hostname.includes("."); } catch { return false; }
  }, "Enter a website address starting with https://");
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

export const bookingSchema = z.object({
  tour_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date"),
  adults: z.coerce.number().int().min(1, "At least one adult").max(100),
  children: z.coerce.number().int().min(0).max(100).default(0),
  method: z.enum(["card", "promptpay"]),
  name: z.string().trim().min(2, "Please enter your full name").max(120),
  email: z.string().trim().email("Please enter a valid email — your confirmation goes there").max(200),
  phone: opt(30),
  country: opt(80),
  pickup: opt(300),
  notes: opt(2000),
  accept_terms: z.literal("on", { message: "Please accept the booking terms" }),
});

export const paymentReportSchema = z.object({
  reference: z.string().trim().regex(/^[A-Z0-9-]{4,40}$/i, "Invalid booking reference"),
  token: z.string().trim().regex(/^[A-Za-z0-9_-]{10,200}$/, "Invalid booking link"),
  customer_reference: opt(120),
  note: opt(1000),
});

export const enquirySchema = z.object({
  operator_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: optEmail,
  phone: opt(30),
  message: z.string().trim().min(5, "Please write a short message").max(4000),
  website: z.string().max(0).optional(),
}).refine((v) => v.email || v.phone, { message: "Please give an email or phone number", path: ["email"] });

export const operatorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: opt(160),
  description: opt(5000),
  location: opt(160),
  brand_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a brand colour"),
  contact_phone: opt(30),
  whatsapp: opt(30),
  line_id: opt(60),
  public_email: optEmail,
  website: optUrl,
  license_number: opt(80),
  cancellation_policy: opt(3000),
});

export const operatorAdminSchema = z.object({
  slug,
  status: z.enum(["pending", "active", "suspended"]),
  verification_status: z.enum(["unverified", "pending", "verified", "rejected"]),
  is_featured: z.boolean(),
});

export const paymentSettingsSchema = z.object({
  promptpay_id_type: z.enum(["phone", "national_id", "tax_id", "ewallet"]).optional().or(z.literal("")).transform((v) => v || null),
  promptpay_id: opt(20),
  payment_account_name: opt(160),
  bank_name: opt(120),
  private_email: optEmail,
});

export const tourSchema = z.object({
  operator_id: z.string().uuid("Choose an operator"),
  title: z.string().trim().min(2).max(160),
  slug,
  category: opt(60),
  summary: opt(300),
  description: opt(8000),
  duration_text: opt(120),
  meeting_point: opt(300),
  included: opt(3000),
  not_included: opt(3000),
  what_to_bring: opt(3000),
  price_thb: z.coerce.number().positive("Price must be more than 0").max(10_000_000),
  child_price_thb: z.string().optional().transform((v) => (v === undefined || v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Child price must be 0 or more"),
  child_age_note: opt(80),
  min_guests: z.coerce.number().int().min(1).max(500),
  max_guests_per_booking: z.coerce.number().int().min(1).max(500),
  daily_capacity: z.coerce.number().int().min(1).max(5000),
  operating_days: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Choose at least one operating day"),
  min_notice_days: z.coerce.number().int().min(0).max(60),
  max_advance_days: z.coerce.number().int().min(1).max(730),
  available_from: z.string().optional().transform((v) => v || null)
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
  available_until: z.string().optional().transform((v) => v || null)
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
  status: z.enum(["draft", "active", "archived"]),
  sort_order: z.coerce.number().int().min(0).max(10000),
}).refine((v) => v.max_guests_per_booking <= v.daily_capacity, { message: "Max group size can't be more than daily capacity", path: ["max_guests_per_booking"] })
  .refine((v) => v.min_guests <= v.max_guests_per_booking, { message: "Minimum guests can't be more than max group size", path: ["min_guests"] });

export function formToObject(fd: FormData, booleans: string[] = [], arrays: string[] = []) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !arrays.includes(k)) obj[k] = v;
  for (const b of booleans) obj[b] = fd.get(b) === "on";
  for (const a of arrays) obj[a] = fd.getAll(a).map(String);
  return obj;
}

export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Please check the form";
}

export const applicationSchema = z.object({
  business_name: z.string().trim().min(2, "Enter your business name").max(120),
  contact_name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email. Your login invite is sent here").max(200),
  phone: z.string().trim().max(30).regex(/^[+0-9 ()-]{0,30}$/, "Enter a valid phone number").optional().transform((v) => v || null),
  line_id: opt(60),
  location: opt(120),
  activities: z.array(z.string().regex(/^[a-z]+$/)).max(12).default([]),
  website: optUrl,
  licence_number: z.string().trim().min(3, "Enter your TAT tour business licence number").max(80),
  preferred_slug: z.string().trim().toLowerCase().max(60).optional()
    .transform((v) => (v ? v.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : null))
    .refine((v) => v === null || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v), "Use letters, numbers and hyphens"),
  message: opt(2000),
  accept_terms: z.literal("on", { message: "Please accept the operator terms" }),
  company_url: z.string().max(0).optional(), // honeypot: real people never see this field
});
