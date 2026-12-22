// Row types matching supabase/migrations (regenerate exact types with `npm run db:types`).
export type AppRole = "admin" | "operator" | "customer";
export type OperatorStatus = "pending" | "active" | "suspended";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type TourStatus = "draft" | "active" | "archived";
export type BookingStatus = "pending_payment" | "payment_reported" | "confirmed" | "completed" | "cancelled" | "refunded" | "expired";
export type PaymentMethod = "card" | "promptpay";
export type PaymentStatus = "reported" | "confirmed" | "rejected";
export type DocumentStatus = "submitted" | "verified" | "rejected";
export type CommissionStatus = "outstanding" | "paid" | "void";
export type PromptPayIdType = "phone" | "national_id" | "tax_id" | "ewallet";

export interface Profile { id: string; full_name: string | null; role: AppRole; operator_id: string | null }

export interface Operator {
  id: string; slug: string; name: string; tagline: string | null; description: string | null; location: string | null;
  logo_path: string | null; cover_path: string | null; brand_color: string; contact_phone: string | null;
  whatsapp: string | null; line_id: string | null; public_email: string | null; website: string | null;
  license_number: string | null; cancellation_policy: string | null; status: OperatorStatus;
  verification_status: VerificationStatus; is_featured: boolean; is_demo: boolean; created_at: string;
}

export interface OperatorPrivate {
  operator_id: string; commission_rate: number; stripe_key_hint: string | null; stripe_mode: "test" | "live" | null;
  stripe_key_encrypted: string | null; stripe_webhook_secret_encrypted: string | null;
  promptpay_id_type: PromptPayIdType | null; promptpay_id: string | null; payment_account_name: string | null;
  bank_name: string | null; private_email: string | null;
  plan: "starter" | "pro" | "custom"; growth_rate: number; monthly_fee_thb: number; billing_hold_override: boolean;
}

export interface TourImage { id: string; tour_id: string; storage_path: string; alt_text: string | null; width: number | null; height: number | null; sort_order: number }

export interface Tour {
  id: string; operator_id: string; slug: string; title: string; category: string | null; summary: string | null;
  description: string | null; duration_text: string | null; meeting_point: string | null; included: string | null;
  not_included: string | null; what_to_bring: string | null; price_thb: number; child_price_thb: number | null;
  child_age_note: string | null; min_guests: number; max_guests_per_booking: number; daily_capacity: number;
  operating_days: number[]; min_notice_days: number; max_advance_days: number; available_from: string | null;
  available_until: string | null; status: TourStatus; is_featured: boolean; sort_order: number; created_at: string;
}
export interface TourWithImages extends Tour { images: TourImage[] }

export interface Booking {
  id: string; reference: string; operator_id: string; tour_id: string | null; tour_title: string; tour_date: string;
  adults: number; children: number; guests: number; adult_price_thb: number; child_price_thb: number; total_thb: number;
  commission_rate: number; payment_method: PaymentMethod; status: BookingStatus; hold_expires_at: string | null;
  customer_name: string; customer_email: string; customer_phone: string | null; customer_country: string | null;
  pickup_location: string | null; customer_notes: string | null; stripe_session_id: string | null;
  operator_notes: string | null; paid_at: string | null; cancelled_at: string | null; created_at: string;
  source: "direct" | "ads"; source_detail: string | null;
}

export interface Payment {
  id: string; booking_id: string; method: PaymentMethod; provider: string; external_id: string | null; amount_thb: number;
  presentment_currency: string | null; presentment_amount: number | null; status: PaymentStatus;
  customer_reference: string | null; customer_note: string | null; evidence_path: string | null;
  verified_at: string | null; verification_note: string | null; created_at: string;
}

export interface Commission {
  id: string; booking_id: string; operator_id: string; sale_amount_thb: number; rate: number; commission_thb: number;
  status: CommissionStatus; commission_payment_id: string | null; earned_at: string; paid_at: string | null; invoice_id: string | null;
  refund_claimed_at: string | null; refund_note: string | null; refund_reviewed_at: string | null; refund_approved: boolean | null;
}

export interface CustomerBookingView {
  id: string; reference: string; status: BookingStatus; tour_title: string; tour_date: string; adults: number;
  children: number; adult_price_thb: number; child_price_thb: number; total_thb: number; payment_method: PaymentMethod;
  hold_expires_at: string | null; paid_at: string | null; customer_name: string; customer_email: string;
  pickup_location: string | null; created_at: string; stripe_session_id: string | null;
  tour: { slug: string; meeting_point: string | null; duration_text: string | null; what_to_bring: string | null } | null;
  operator: Pick<Operator, "id" | "slug" | "name" | "brand_color" | "logo_path" | "contact_phone" | "whatsapp" | "line_id" | "public_email" | "cancellation_policy">;
  promptpay: { id_type: PromptPayIdType; id: string; account_name: string | null; bank_name: string | null } | null;
  latest_payment: { status: PaymentStatus; created_at: string; presentment_currency: string | null; presentment_amount: number | null } | null;
}

export type ActionState = { ok: boolean; message?: string } | null;

export type InvoiceStatus = "open" | "payment_reported" | "paid" | "void";
export interface PlatformInvoice {
  id: string; number: string; operator_id: string; period: string; plan: "starter" | "pro" | "custom";
  bookings_count: number; sales_thb: number; commission_thb: number; subscription_thb: number; total_thb: number;
  status: InvoiceStatus; issued_at: string; due_on: string; operator_reference: string | null; reported_at: string | null;
  paid_at: string | null; paid_method: string | null; paid_reference: string | null; notes: string | null;
}
