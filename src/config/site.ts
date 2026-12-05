export const siteConfig = {
  /** Brand name. Override with NEXT_PUBLIC_SITE_NAME if it ever changes. */
  name: process.env.NEXT_PUBLIC_SITE_NAME || "Reptara",
  tagline: "Captive-bred reptiles from verified Thai breeders",
  description:
    "A specialist marketplace for responsibly captive-bred reptiles in Thailand. Every listing is documented and every breeder is reviewed.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, ""),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  currency: "THB",
} as const;

export function whatsappLink(message?: string, number: string = siteConfig.whatsappNumber) {
  const n = number.replace(/\D/g, "");
  if (!n) return null;
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
