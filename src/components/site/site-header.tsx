import Link from "next/link";
import { Logo } from "./logo";
import { IconMenu, IconWhatsApp } from "@/components/ui/icons";
import { whatsappLink } from "@/config/site";

const nav = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/breeders", label: "Breeders" },
  { href: "/responsible-breeding", label: "Responsible breeding" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const wa = whatsappLink("Hi, I have a question about an animal on your marketplace.");
  return (
    <header className="sticky top-0 z-40 border-b border-bone-100/8 bg-ink-900/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="btn btn-ghost">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <IconWhatsApp className="size-4" /> WhatsApp
            </a>
          )}
          <Link href="/marketplace" className="btn btn-primary btn-sm">Browse reptiles</Link>
        </div>

        {/* Mobile menu: native <details>, works without JavaScript */}
        <details className="group relative md:hidden">
          <summary className="btn btn-ghost list-none px-2 [&::-webkit-details-marker]:hidden" aria-label="Open menu">
            <IconMenu />
          </summary>
          <div className="absolute right-0 mt-2 w-64 card p-2 shadow-2xl shadow-black/50">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="block rounded-xl px-4 py-3 text-bone-100 hover:bg-ink-800">
                {n.label}
              </Link>
            ))}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-2 rounded-xl px-4 py-3 text-forest-300 hover:bg-ink-800">
                <IconWhatsApp className="size-4" /> WhatsApp us
              </a>
            )}
          </div>
        </details>
      </div>
    </header>
  );
}
