import { notFound } from "next/navigation";
import { OperatorLogo } from "@/components/site/operator-logo";
import { StorageImage } from "@/components/site/tour-image";
import { TourCard } from "@/components/site/tour-card";
import { Badge } from "@/components/ui/badge";
import { IconCard, IconPin, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { whatsappLink } from "@/config/site";
import { getOperatorBySlug, getOperatorTours, getPaymentOptions } from "@/lib/queries";
import { lines, paymentMethodsLine, safeExternalUrl } from "@/lib/format";

export const revalidate = 300; // cached; refreshed every 5 min and whenever the operator saves changes

export default async function OperatorHome({ params }: { params: Promise<{ operator: string }> }) {
  const op = await getOperatorBySlug((await params).operator);
  if (!op) notFound();
  const [tours, payOptions] = await Promise.all([getOperatorTours(op.id), getPaymentOptions(op.id)]);
  const wa = whatsappLink(`Hi ${op.name}, I'd like to ask about your tours.`, op.whatsapp ?? "");

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <StorageImage bucket="operator-media" path={op.cover_path} alt={op.name} priority sizes="100vw" className="absolute inset-0 -z-10 h-full w-full" />
        <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--brand) 45%, #1f1c2f) 0%, color-mix(in srgb, var(--brand) 30%, #1f1c2fcc) 35%, transparent 80%)" }} />
        <div className="container-page flex min-h-[48vh] flex-col justify-end pb-12 pt-24 text-white sm:min-h-[56vh]">
          <div className="reveal flex max-w-3xl flex-col gap-5 sm:flex-row sm:items-end">
            <div className="shrink-0 rotate-[-3deg]"><OperatorLogo operator={op} size={84} /></div>
            <div className="space-y-3">
              {op.is_demo && <Badge tone="amber">Demo operator — not a real business</Badge>}
              <h1 className="text-4xl leading-[1.05] text-white sm:text-6xl">{op.name}</h1>
              {op.tagline && <p className="text-lg text-white/90">{op.tagline}</p>}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
                {op.location && <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/15 px-3 py-1 backdrop-blur"><IconPin className="size-4" /> {op.location}</span>}
                {op.verification_status === "verified" && <span className="stamp bg-paper/95" style={{ ["--stamp" as string]: "#3b6b4e" }}><IconShield className="size-4" /> Licensed & verified</span>}
              </div>
            </div>
          </div>
        </div>
      </section>
      <div className="pakama h-2.5 border-y-2 border-ink-950" />

      <section className="container-page py-14">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="eyebrow text-lg">Book online, pay securely</p>
            <h2 className="text-3xl sm:text-5xl">Our tours</h2>
          </div>
          <p className="inline-flex items-center gap-2 rounded-full border border-ink-300 bg-paper px-3.5 py-1.5 text-sm text-ink-700"><IconCard className="size-4 text-brand" /> {paymentMethodsLine(payOptions)}</p>
        </div>
        {tours.length === 0 ? (
          <div className="card p-10 text-center text-ink-500">New tours are coming soon. {wa && <a href={wa} className="text-brand underline">Message us</a>} to book in the meantime.</div>
        ) : (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {tours.map((t, i) => <TourCard key={t.id} tour={t} operatorSlug={op.slug} priority={i < 3} />)}
          </div>
        )}
      </section>

      {(op.description || op.cancellation_policy) && (
        <section className="container-page grid gap-10 py-10 lg:grid-cols-[1.4fr_1fr]">
          {op.description && (
            <div>
              <p className="eyebrow mb-1">Who we are</p>
              <h2 className="mb-5 text-3xl sm:text-4xl">About us</h2>
              <div className="space-y-4 text-lg leading-relaxed text-ink-700">{lines(op.description).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
          <aside className="card h-fit space-y-5 border-2 border-ink-950 p-6 text-sm">
            {op.cancellation_policy && (
              <div>
                <h3 className="mb-1 font-sans text-sm font-semibold">Cancellation policy</h3>
                <p className="whitespace-pre-line text-ink-700">{op.cancellation_policy}</p>
              </div>
            )}
            <div className="space-y-1 text-ink-700">
              <h3 className="mb-1 font-sans text-sm font-semibold text-ink-950">Contact</h3>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-brand"><IconWhatsApp className="size-4" /> WhatsApp</a>}
              {op.contact_phone && <a href={`tel:${op.contact_phone}`} className="block">{op.contact_phone}</a>}
              {op.public_email && <a href={`mailto:${op.public_email}`} className="block">{op.public_email}</a>}
              {op.line_id && <p>LINE: {op.line_id}</p>}
              {safeExternalUrl(op.website) && <a href={safeExternalUrl(op.website)!} target="_blank" rel="noopener noreferrer nofollow" className="block text-brand">{op.website!.replace(/^https?:\/\//, "")}</a>}
            </div>
          </aside>
        </section>
      )}
    </>
  );
}
