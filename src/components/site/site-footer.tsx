import Link from "next/link";
import { Logo } from "./logo";
import { siteConfig } from "@/config/site";

const legal = [
  { href: "/legal/terms", label: "Terms & conditions" },
  { href: "/legal/privacy", label: "Privacy policy" },
  { href: "/legal/animal-welfare", label: "Animal welfare" },
  { href: "/legal/seller-requirements", label: "Seller requirements" },
  { href: "/legal/prohibited-species", label: "Prohibited species policy" },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-bone-100/8 bg-ink-950/60">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-bone-500">{siteConfig.description}</p>
        </div>
        <div>
          <h3 className="mb-3 font-sans text-sm font-semibold text-bone-100">Marketplace</h3>
          <ul className="space-y-2 text-sm text-bone-500">
            <li><Link className="hover:text-bone-100" href="/marketplace">Browse reptiles</Link></li>
            <li><Link className="hover:text-bone-100" href="/breeders">Our breeders</Link></li>
            <li><Link className="hover:text-bone-100" href="/responsible-breeding">Responsible breeding</Link></li>
            <li><Link className="hover:text-bone-100" href="/contact">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-sans text-sm font-semibold text-bone-100">Policies</h3>
          <ul className="space-y-2 text-sm text-bone-500">
            {legal.map((l) => (
              <li key={l.href}><Link className="hover:text-bone-100" href={l.href}>{l.label}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-bone-100/6 py-6">
        <p className="container-page text-xs text-bone-500">
          © {new Date().getFullYear()} {siteConfig.name}. Captive-bred animals only. We do not sell wild-caught or protected species without full legal authorisation.
        </p>
      </div>
    </footer>
  );
}
