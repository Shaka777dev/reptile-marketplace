export const siteConfig = {
  /** Platform name (the operators' pages show their own brand). */
  name: process.env.NEXT_PUBLIC_SITE_NAME || "BeyondStride Booking",
  tagline: "Online booking and payments for Thai tour operators",
  description:
    "Your own booking page with a live calendar and card, Apple Pay and PromptPay payments straight to your account. Built for tour operators in Thailand.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, ""),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
} as const;

export function whatsappLink(message?: string, number: string = siteConfig.whatsappNumber) {
  const n = (number || "").replace(/\D/g, "");
  if (!n) return null;
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
