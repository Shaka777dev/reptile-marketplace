import Link from "next/link";
import { LangSwitch } from "@/components/ui/lang-switch";
import { siteConfig } from "@/config/site";
import { translator, type Lang } from "@/lib/i18n";

/** Wordmark: the platform name with a small woven tag. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`}>
      <span aria-hidden="true" className="pakama inline-block size-7 rotate-[-6deg] rounded-md border-2 border-ink-950 transition group-hover:rotate-0" />
      <span className="font-display text-lg leading-none text-ink-950 sm:text-xl">{siteConfig.name}</span>
    </Link>
  );
}

/** Header for the platform's own pages (home, pricing, join, legal). */
export function PlatformHeader({ lang, active }: { lang: Lang; active?: "pricing" | "join" }) {
  const tr = translator(lang);
  const link = (href: string, label: string, on: boolean) => (
    <Link href={href} className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${on ? "bg-ink-950 text-sand-50" : "text-ink-700 hover:bg-ink-100"}`}>{label}</Link>
  );
  return (
    <header className="relative z-30 bg-sand-50/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Wordmark />
        <nav className="flex items-center gap-1">
          <span className="hidden sm:inline">{link("/pricing", tr("Pricing"), active === "pricing")}</span>
          <span className="hidden sm:inline">{link("/login", tr("Operator login"), false)}</span>
          <LangSwitch lang={lang} className="ml-1" />
          <Link href="/join" className="btn btn-primary btn-sm ml-2 hidden md:inline-flex">{tr("Get your booking page")}</Link>
        </nav>
      </div>
      <div className="weave" />
    </header>
  );
}

export function PlatformFooter({ lang }: { lang: Lang }) {
  const tr = translator(lang);
  return (
    <footer className="mt-auto bg-ink-950 text-sand-100">
      <div className="weave" />
      <div className="container-page grid gap-8 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="font-display text-2xl text-sand-50">{siteConfig.name}</p>
          <p className="max-w-sm text-sm text-sand-200/80">{tr("Online booking and payments for tour operators in Thailand. Made in Bangkok.")}</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-hand text-turmeric-500">{tr("For operators")}</p>
          <Link href="/join" className="block hover:text-white">{tr("Get your booking page")}</Link>
          <Link href="/pricing" className="block hover:text-white">{tr("Pricing")}</Link>
          <Link href="/login" className="block hover:text-white">{tr("Operator login")}</Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-hand text-turmeric-500">{tr("The small print")}</p>
          <Link href="/legal/booking-terms" className="block hover:text-white">{tr("Booking terms")}</Link>
          <Link href="/legal/privacy" className="block hover:text-white">{tr("Privacy")}</Link>
          <Link href="/legal/operator-terms" className="block hover:text-white">{tr("Operator terms")}</Link>
        </div>
      </div>
      <div className="container-page border-t border-white/10 py-5 text-xs text-sand-200/60">© {new Date().getFullYear()} {siteConfig.name}</div>
    </footer>
  );
}
