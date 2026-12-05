import type { Metadata } from "next";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { IconWhatsApp } from "@/components/ui/icons";
import { siteConfig, whatsappLink } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: "Ask about an animal, care or delivery." };

export default function ContactPage() {
  const wa = whatsappLink("Hi, I have a question about your reptile marketplace.");
  return (
    <div className="container-page grid max-w-5xl gap-10 py-12 sm:py-16 md:grid-cols-[1fr_1.3fr]">
      <div className="space-y-5">
        <p className="eyebrow">Contact</p>
        <h1 className="text-4xl">Talk to us</h1>
        <p className="leading-relaxed text-bone-300">
          Questions about a listing, care, collection or delivery? Send us a message and we&apos;ll get back to you — usually
          the same day.
        </p>
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary py-3">
            <IconWhatsApp /> Chat on WhatsApp
          </a>
        )}
        {siteConfig.contactEmail && (
          <p className="text-sm text-bone-500">
            Email: <a className="text-forest-300 hover:underline" href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>
          </p>
        )}
      </div>
      <div className="card p-6 sm:p-8"><EnquiryForm /></div>
    </div>
  );
}
