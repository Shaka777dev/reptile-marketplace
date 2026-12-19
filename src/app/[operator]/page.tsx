import { notFound } from "next/navigation";
import { StorageImage } from "@/components/site/tour-image";
import { TourCard } from "@/components/site/tour-card";
import { StillScene } from "@/components/site/still-scene";
import { Badge } from "@/components/ui/badge";
import { IconCard, IconPin, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { sceneFor } from "@/config/scenes";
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
      <section className="relative isolate overflow-hidden bg-brand text-white">
        {op.cover_path ? <>
        <StorageImage bucket="operator-media" path={op.cover_path} alt={op.name} priority sizes="100vw" className="absolute inset-0 -z-10 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
        </> : (
          <div className="absolute inset-x-0 bottom-0 -z-10 h-56 md:inset-y-0 md:left-1/2 md:h-auto" aria-hidden="true">
            <StillScene scene={sceneFor(`${tours[0]?.category ?? ""} ${tours[0]?.title ?? op.name}`)} />
          </div>
        )}
        <div className={`container-page flex flex-col justify-end py-12 sm:min-h-[52vh] ${op.cover_path ? "min-h-[46vh]" : "pb-64 md:justify-center md:pb-12"}`}>
          <div className={`max-w-2xl space-y-4 ${op.cover_path ? "" : "md:max-w-[46%]"}`}>
            {op.is_demo && <Badge tone="amber">Demo operator, not a real business</Badge>}
            <h1 className="text-5xl leading-[1.05] text-white sm:text-7xl">{op.name}</h1>
            {op.tagline && <p className="text-lg">{op.tagline}</p>}
            <div className="flex flex-wrap gap-4 pt-1">
              {op.location && <span className="inline-flex items-center gap-1.5"><IconPin className="size-4" /> {op.location}</span>}
              {op.verification_status === "verified" && <span className="inline-flex items-center gap-1.5"><IconShield className="size-4" /> Licensed & verified operator</span>}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-4xl sm:text-5xl">Our tours</h2>
          </div>
          <p className="inline-flex items-center gap-2 text-sm text-ink-500"><IconCard className="size-4" /> {paymentMethodsLine(payOptions)}</p>
        </div>
        {tours.length === 0 ? (
          <div className="card p-10 text-center text-ink-500">New tours are coming soon. {wa && <a href={wa} className="text-brand underline">Message us</a>} to book in the meantime.</div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {tours.map((t, i) => <TourCard key={t.id} tour={t} operatorSlug={op.slug} priority={i < 3} />)}
          </div>
        )}
      </section>

      {(op.description || op.cancellation_policy) && (
        <section className="container-page grid gap-8 py-8 lg:grid-cols-[1.4fr_1fr]">
          {op.description && (
            <div>
              <h2 className="mb-4 text-2xl">About us</h2>
              <div className="space-y-3 leading-relaxed text-ink-700">{lines(op.description).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
          <aside className="card h-fit space-y-4 p-6 text-sm">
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
