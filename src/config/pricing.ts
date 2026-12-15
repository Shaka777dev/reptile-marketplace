/**
 * BeyondStride Booking pricing. Change numbers here (and the plan presets
 * in the admin form follow). Existing operators keep the rates saved on their
 * account until an admin changes them.
 */
export type PlanId = "starter" | "pro" | "custom";

export const PLANS: Record<Exclude<PlanId, "custom">, { name: string; rate: number; monthlyFee: number; blurb: string }> = {
  starter: { name: "Starter", rate: 3, monthlyFee: 0, blurb: "No monthly fee. Pay only when you get paid." },
  pro: { name: "Pro", rate: 1, monthlyFee: 1490, blurb: "For busy operators: a low rate on every booking." },
};

/** Fee on bookings that come from BeyondStride's own advertising. */
export const GROWTH_RATE = 15;

/** Ad links look like https://site/{operator}?bs_ad=campaign-name */
export const AD_PARAM = "bs_ad";
export const AD_COOKIE = "bs_ad";
export const AD_WINDOW_DAYS = 30;

/** Invoices are due this many days after they are issued… */
export const INVOICE_DUE_DAYS = 7;
/** …and the booking page pauses if still unpaid this many days after the due date. */
export const PAUSE_AFTER_DAYS = 14;

/** Pro is cheaper than Starter above this monthly online sales figure. */
export const PRO_BREAK_EVEN_THB = Math.ceil(PLANS.pro.monthlyFee / ((PLANS.starter.rate - PLANS.pro.rate) / 100));

export const planLabel: Record<PlanId, string> = { starter: "Starter", pro: "Pro", custom: "Custom" };
