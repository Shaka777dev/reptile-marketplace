import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const thaiPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d+]/g, ""))
  .refine((v) => /^\+?\d{9,15}$/.test(v), "Please enter a valid phone number");

export const orderSchema = z.object({
  animal_id: z.string().uuid(),
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: thaiPhone,
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, "Please enter a valid email"),
  notes: optionalText(2000),
  accept_terms: z.literal("on", { errorMap: () => ({ message: "Please accept the terms to continue" }) }),
});

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z.string().trim().max(30).optional().transform((v) => (v ? v : null)),
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, "Please enter a valid email"),
  message: z.string().trim().min(5, "Please write a short message").max(4000),
  animal_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  website: z.string().max(0).optional(), // honeypot
}).refine((v) => v.phone || v.email, { message: "Please give a phone number or email", path: ["phone"] });

export const paymentReportSchema = z.object({
  reference: z.string().trim().min(4).max(40),
  token: z.string().trim().min(10).max(200),
  customer_reference: optionalText(120),
  note: optionalText(1000),
});

const priceSchema = z.coerce.number().positive("Price must be greater than 0").max(10_000_000);

export const animalSchema = z.object({
  breeder_id: z.string().uuid("Choose a breeder"),
  species_id: z.string().uuid("Choose a species"),
  name: optionalText(120),
  morph: optionalText(120),
  sex: z.enum(["male", "female", "unknown"]),
  hatch_date: z.string().optional().transform((v) => (v ? v : null)),
  estimated_age: optionalText(60),
  captive_bred: z.boolean(),
  origin_country: optionalText(80),
  origin_verified: z.boolean(),
  price_thb: priceSchema,
  description: optionalText(5000),
  show_after_sale: z.boolean(),
  is_featured: z.boolean(),
  documentation_status: z.enum(["not_submitted", "submitted", "verified", "rejected"]),
  status: z.enum(["pending_approval", "available", "unavailable", "reserved", "sold"]),
});

export const breederSchema = z.object({
  display_name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  business_name: optionalText(160),
  tagline: optionalText(160),
  description: optionalText(5000),
  location: optionalText(160),
  contact_phone: optionalText(30),
  whatsapp: optionalText(30),
  line_id: optionalText(60),
  public_email: optionalText(200),
  status: z.enum(["pending", "active", "suspended"]),
  verification_status: z.enum(["unverified", "pending", "verified", "rejected"]),
  is_featured: z.boolean(),
});

export const breederPrivateSchema = z.object({
  commission_rate: z.coerce.number().min(0).max(100),
  promptpay_id_type: z.enum(["phone", "national_id", "tax_id", "ewallet"]).optional().or(z.literal("")).transform((v) => v || null),
  promptpay_id: optionalText(20),
  payment_account_name: optionalText(160),
  bank_name: optionalText(120),
  private_email: optionalText(200),
  admin_notes: optionalText(5000),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  description: optionalText(1000),
  sort_order: z.coerce.number().int().min(0).max(10000),
  is_active: z.boolean(),
});

export const speciesSchema = z.object({
  category_id: z.string().uuid("Choose a category"),
  common_name: z.string().trim().min(2).max(120),
  scientific_name: z.string().trim().min(3).max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  description: optionalText(2000),
  eligibility: z.enum(["under_review", "eligible", "restricted", "prohibited"]),
  cites_appendix: z.enum(["I", "II", "III", "none", "unknown"]).optional().or(z.literal("")).transform((v) => v || null),
  requires_permit: z.boolean(),
  eligibility_notes: optionalText(4000),
  is_active: z.boolean(),
});

/** Turn checkbox fields ("on" | null) into booleans before parsing. */
export function formToObject(fd: FormData, booleans: string[] = []) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v === "string") obj[k] = v;
  }
  for (const b of booleans) obj[b] = fd.get(b) === "on";
  return obj;
}

export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Please check the form";
}
