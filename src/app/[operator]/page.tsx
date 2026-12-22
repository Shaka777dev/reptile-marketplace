import { notFound } from "next/navigation";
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
    <div className="relative">
      <div className="garland z-10" />
      {op.cover_path && <StorageImage bucket="operator-media" path={op.cover_path} alt={op.name} priority sizes="100vw" className="h-[34vh] min-h-56 md:h-[52vh]" />}
      <section className="yam bg-brand-soft text-brand [--yam:.065]"><div className={`container-page pb-10 md:pb-14 ${op.cover_path ? "pt-10 md:pt-14" : "pt-28 md:pt-44"}`}>
        {op.is_demo && <p className="mb-4"><Badge tone="amber">Demo operator, not a real business</Badge></p>}
        <h1 className="max-w-[18ch] text-[2.6rem] sm:text-6xl">{op.name}</h1>
        {op.tagline && <p className="mt-4 max-w-[56ch] text-lg text-ink-700">{op.tagline}</p>}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-ink-700">
          {op.location && <span className="inline-flex items-center gap-2"><IconPin className="size-[18px] text-brand" /> {op.location}</span>}
          {op.verification_status === "verified" && <span className="inline-flex items-center gap-2"><IconShield className="size-[18px] text-brand" /> Licensed & verified operator</span>}
          <span className="inline-flex items-center gap-2"><IconCard className="size-[18px] text-brand" /> {paymentMethodsLine(payOptions)}</span>
        </div>
      </div></section>

      <section className="container-page py-12 md:py-16">
        <h2 className="display mb-6 text-3xl md:text-4xl">Our tours</h2>
        {tours.length === 0 ? (
          <p className="note">New tours are coming soon.{wa && <> <a href={wa} className="link">Message us on WhatsApp</a> to book in the meantime.</>}</p>
        ) : (
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {tours.map((t, i) => <TourCard key={t.id} tour={t} operatorSlug={op.slug} priority={i < 3} />)}
          </div>
        )}
      </section>

      {(op.description || op.cancellation_policy) && (
        <section className="container-page"><div className="grid gap-x-16 gap-y-10 border-t border-ink-100 py-12 lg:grid-cols-[1.4fr_1fr]">
          {op.description && (
            <div>
              <h2 className="display mb-4 text-2xl md:text-3xl">About us</h2>
              <div className="max-w-[68ch] space-y-3 leading-relaxed text-ink-700">{lines(op.description).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
          <aside className="h-fit space-y-8">
            {op.cancellation_policy && (
              <div>
                <h3 className="mb-2 text-lg">Cancellation policy</h3>
                <p className="whitespace-pre-line text-ink-700">{op.cancellation_policy}</p>
              </div>
            )}
            <div className="space-y-1 text-ink-700">
              <h3 className="mb-2 text-lg">Contact</h3>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-brand"><IconWhatsApp className="size-4" /> WhatsApp</a>}
              {op.contact_phone && <a href={`tel:${op.contact_phone}`} className="block">{op.contact_phone}</a>}
              {op.public_email && <a href={`mailto:${op.public_email}`} className="block">{op.public_email}</a>}
              {op.line_id && <p>LINE: {op.line_id}</p>}
              {safeExternalUrl(op.website) && <a href={safeExternalUrl(op.website)!} target="_blank" rel="noopener noreferrer nofollow" className="block text-brand">{op.website!.replace(/^https?:\/\//, "")}</a>}
            </div>
          </aside>
        </div></section>
      )}
    </div>
  );
}
