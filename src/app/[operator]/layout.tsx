import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div style={{ ["--brand" as string]: op.brand_color }} className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-ink-300/70 bg-sand-50/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link href={`/${op.slug}`} className="flex min-w-0 items-center gap-3">
            <OperatorLogo operator={op} size={36} />
            <span className="truncate font-display text-xl text-ink-950">{op.name}</span>
          </Link>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm shrink-0">
              <IconWhatsApp className="size-4 text-emerald-600" /> <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-24 bg-ink-950 text-sand-200/80">
        <div className="pakama h-2" />
        <div className="container-page flex flex-col gap-3 py-8 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {op.name}
            {op.license_number && <> · Licence {op.license_number}</>}
          </p>
          <p className="flex flex-wrap gap-4">
            <Link href="/legal/booking-terms" className="hover:text-white">Booking terms</Link>
            <Link href="/legal/privacy" className="hover:text-white">Privacy</Link>
            <span>Secure booking by <Link href="/" className="font-medium text-sand-50 hover:text-white">{siteConfig.name}</Link></span>
          </p>
        </div>
      </footer>
    </div>
  );
}
