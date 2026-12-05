// Hand-written row types matching supabase/migrations. Regenerate exact types
// with `npm run db:types` once the Supabase project exists.

export type AppRole = "admin" | "breeder" | "customer";
export type BreederStatus = "pending" | "active" | "suspended";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type SpeciesEligibility = "under_review" | "eligible" | "restricted" | "prohibited";
export type AnimalSex = "male" | "female" | "unknown";
export type AnimalStatus = "pending_approval" | "available" | "reserved" | "sold" | "unavailable";
export type DocumentStatus = "not_submitted" | "submitted" | "verified" | "rejected";
export type OrderStatus =
  | "new_enquiry"
  | "awaiting_payment"
  | "payment_reported"
  | "payment_confirmed"
  | "completed"
  | "cancelled"
  | "refunded";
export type PaymentStatus = "reported" | "confirmed" | "rejected";
export type CommissionStatus = "outstanding" | "paid" | "void";
export type PromptPayIdType = "phone" | "national_id" | "tax_id" | "ewallet";

export interface Profile {
  id: string;
  full_name: string | null;
  role: AppRole;
  breeder_id: string | null;
}

export interface Breeder {
  id: string;
  slug: string;
  display_name: string;
  business_name: string | null;
  tagline: string | null;
  description: string | null;
  location: string | null;
  logo_path: string | null;
  cover_path: string | null;
  contact_phone: string | null;
  whatsapp: string | null;
  line_id: string | null;
  public_email: string | null;
  status: BreederStatus;
  verification_status: VerificationStatus;
  is_featured: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface BreederPrivate {
  breeder_id: string;
  commission_rate: number;
  promptpay_id_type: PromptPayIdType | null;
  promptpay_id: string | null;
  payment_account_name: string | null;
  bank_name: string | null;
  private_email: string | null;
  admin_notes: string | null;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Species {
  id: string;
  category_id: string;
  slug: string;
  common_name: string;
  scientific_name: string;
  description: string | null;
  eligibility: SpeciesEligibility;
  cites_appendix: string | null;
  requires_permit: boolean;
  eligibility_notes: string | null;
  eligibility_reviewed_at: string | null;
  is_active: boolean;
}

export interface AnimalImage {
  id: string;
  animal_id: string;
  storage_path: string;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
}

export interface Animal {
  id: string;
  reference_code: string;
  breeder_id: string;
  species_id: string;
  name: string | null;
  morph: string | null;
  sex: AnimalSex;
  hatch_date: string | null;
  estimated_age: string | null;
  captive_bred: boolean;
  origin_country: string | null;
  origin_verified: boolean;
  price_thb: number;
  description: string | null;
  status: AnimalStatus;
  show_after_sale: boolean;
  documentation_status: DocumentStatus;
  is_featured: boolean;
  is_demo: boolean;
  approved_at: string | null;
  hold_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Animal joined with species (+category), breeder and images — used on the storefront. */
export interface AnimalWithRelations extends Animal {
  species: Pick<Species, "id" | "common_name" | "scientific_name" | "slug"> & {
    category: Pick<Category, "id" | "name" | "slug"> | null;
  };
  breeder: Pick<Breeder, "id" | "slug" | "display_name" | "location" | "verification_status" | "logo_path" | "whatsapp" | "contact_phone" | "line_id">;
  images: AnimalImage[];
}

export interface Order {
  id: string;
  reference: string;
  breeder_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_notes: string | null;
  status: OrderStatus;
  total_thb: number;
  commission_rate: number;
  payment_method: string;
  admin_notes: string | null;
  payment_confirmed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  method: string;
  provider: string;
  amount_thb: number;
  status: PaymentStatus;
  customer_reference: string | null;
  customer_note: string | null;
  evidence_path: string | null;
  breeder_acknowledged_at: string | null;
  verified_at: string | null;
  verification_note: string | null;
  received_amount_thb: number | null;
  reported_at: string;
}

export interface Commission {
  id: string;
  order_id: string;
  breeder_id: string;
  sale_amount_thb: number;
  rate: number;
  commission_thb: number;
  breeder_proceeds_thb: number;
  status: CommissionStatus;
  commission_payment_id: string | null;
  paid_at: string | null;
  created_at: string;
}

/** Shape returned by get_order_for_customer(). */
export interface CustomerOrderView {
  id: string;
  reference: string;
  status: OrderStatus;
  total_thb: number;
  currency: string;
  customer_name: string;
  created_at: string;
  hold_expires_at: string | null;
  items: { description: string; price_thb: number; animal_reference: string | null }[];
  breeder: {
    display_name: string;
    slug: string;
    contact_phone: string | null;
    whatsapp: string | null;
    line_id: string | null;
  };
  payment_details: {
    promptpay_id_type: PromptPayIdType;
    promptpay_id: string;
    account_name: string | null;
    bank_name: string | null;
  } | null;
  latest_payment: { status: PaymentStatus; reported_at: string } | null;
}

export type ActionState = { ok: boolean; message?: string } | null;
