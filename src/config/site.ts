export const siteConfig = {
  /** Platform name (the operators' pages show their own brand). */
  name: process.env.NEXT_PUBLIC_SITE_NAME || "BeyondStride Booking",
  tagline: "Online booking and payments for Thai tour operators",
  description:
    "Your own booking page with a live calendar and card, Apple Pay and PromptPay payments straight to your account. Built for tour operators in Thailand.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  /** Our own LINE ID. The LINE buttons stay hidden until this is set. */
  lineId: (process.env.NEXT_PUBLIC_LINE_ID || "").trim(),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
} as const;

/**
 * Opens a LINE chat or add-friend page. Takes an official account (@name), a personal ID (name),
 * or a link copied from LINE. Anything else that looks like a web address is ignored.
 */
export function lineLink(id: string | null | undefined = siteConfig.lineId) {
  const v = (id ?? "").trim();
  if (!v) return null;
  if (/^https:\/\/(line\.me|lin\.ee)\//i.test(v)) return v;
  if (/[\s/:]/.test(v)) return null;
  return v.startsWith("@") ? `https://line.me/R/ti/p/${encodeURIComponent(v)}` : `https://line.me/ti/p/~${encodeURIComponent(v.replace(/^~/, ""))}`;
}
