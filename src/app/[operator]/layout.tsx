import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CookieSettingsButton } from "@/components/site/analytics";
import { brandStyle } from "@/components/site/brand";
import { OperatorLogo } from "@/components/site/operator-logo";
import { IconWhatsApp } from "@/components/ui/icons";
import { siteConfig, whatsappLink } from "@/config/site";
import { getOperatorBySlug } from "@/lib/queries";

export const revalidate = 300; // cached; refreshed every 5 min and whenever the operator saves changes

type Params = Promise<{ operator: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const op = await getOperatorBySlug((await params).operator);
  if (!op) return { title: "Not found" };
  return { title: { default: `${op.name} — Book online`, template: `%s · ${op.name}` }, description: op.tagline ?? undefined };
}

export default async function OperatorLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const op = await getOperatorBySlug((await params).operator);
  if (!op) notFound();
  const wa = whatsappLink(`Hi ${op.name}, I have a question about a booking.`, op.whatsapp ?? "");

  return (
    <div style={brandStyle(op.brand_color)} className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 md:h-[72px] items-center justify-between gap-4">
          <Link href={`/${op.slug}`} className="flex min-w-0 items-center gap-3">
            <OperatorLogo operator={op} size={36} />
            <span className="truncate text-lg font-semibold tracking-[-0.015em] text-ink-950">{op.name}</span>
          </Link>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm shrink-0">
              <IconWhatsApp className="size-4 text-[#128c4b]" /> WhatsApp
            </a>
          )}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-plum text-[#e6d9e1]">
        <div className="container-page flex flex-col gap-6 py-12 text-[15px] md:flex-row md:justify-between">
          <p>
            © {new Date().getFullYear()} {op.name}
            {op.license_number && <span className="block">Licence {op.license_number}</span>}
          </p>
          <p className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <Link href={`/${op.slug}`} className="hover:underline">Home</Link>
            <Link href="/legal/booking-terms" className="hover:underline">Booking terms</Link>
            <Link href="/legal/privacy" className="hover:underline">Privacy</Link>
            <CookieSettingsButton className="hover:underline" />
            <span>Secure booking by <Link href="/" className="font-medium text-white underline underline-offset-[3px]">{siteConfig.name}</Link></span>
          </p>
        </div>
      </footer>
    </div>
  );
}
