import { notFound } from "next/navigation";
import { StorageImage } from "@/components/site/tour-image";
import { TourCard } from "@/components/site/tour-card";
import { Badge } from "@/components/ui/badge";
import { IconCard, IconChat, IconPin, IconShield } from "@/components/ui/icons";
import { lineLink } from "@/config/site";
import { getOperatorBySlug, getOperatorTours, getPaymentOptions } from "@/lib/queries";
import { lines, paymentMethodsLine, safeExternalUrl } from "@/lib/format";

export const revalidate = 300; // cached; refreshed every 5 min and whenever the operator saves changes

export default async function OperatorHome({ params }: { params: Promise<{ operator: string }> }) {
  const op = await getOperatorBySlug((await params).operator);
  if (!op) notFound();
  const [tours, payOptions] = await Promise.all([getOperatorTours(op.id), getPaymentOptions(op.id)]);
  const line = lineLink(op.line_id);
  // Their cover photo, or the first photo of their first tour. With neither, the title sits on their colour.
  const cover = op.cover_path
    ? { bucket: "operator-media" as const, path: op.cover_path }
    : { bucket: "tour-images" as const, path: tours.find((t) => t.images[0])?.images[0].storage_path };
  const fact = "inline-flex items-center gap-2";

  return (
    <>
      <section className={`relative isolate flex flex-col justify-end ${cover.path ? "min-h-[460px] bg-plum text-white md:min-h-[min(640px,72svh)]" : "bg-brand text-[color:var(--brand-ink)]"}`}>
        {cover.path && <StorageImage {...cover} alt="" priority sizes="100vw" className="!absolute inset-0 -z-10"><div className="shade-hero absolute inset-0" /></StorageImage>}
        <div className="container-page pt-24 pb-10 md:pt-36 md:pb-14">
          {op.is_demo && <p className="mb-4"><Badge tone="amber">Demo operator, not a real business</Badge></p>}
          <h1 className="max-w-[18ch] text-[2.6rem] text-current sm:text-6xl">{op.name}</h1>
          {op.tagline && <p className="mt-4 max-w-[56ch] text-lg">{op.tagline}</p>}
          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-2">
            {op.location && <span className={fact}><IconPin className="size-[18px]" /> {op.location}</span>}
            {op.verification_status === "verified" && <span className={fact}><IconShield className="size-[18px]" /> Licensed & verified operator</span>}
            <span className={fact}><IconCard className="size-[18px]" /> {paymentMethodsLine(payOptions)}</span>
          </div>
        </div>
      </section>

      <section className="container-page py-14 md:py-24">
        <h2 className="display mb-8 text-[2rem] md:mb-10 md:text-[2.75rem]">Our tours</h2>
        {tours.length === 0 ? (
          <p className="note">New tours are coming soon.{line && <> <a href={line} target="_blank" rel="noopener noreferrer" className="link">Message us on LINE</a> to book in the meantime.</>}</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {tours.map((t, i) => <TourCard key={t.id} tour={t} operatorSlug={op.slug} location={op.location} priority={i < 3} />)}
          </div>
        )}
      </section>

      {(op.description || op.cancellation_policy) && (
        <section className="bg-mist"><div className="container-page grid gap-x-20 gap-y-12 py-14 md:py-24 lg:grid-cols-[1.4fr_1fr]">
          {op.description && (
            <div>
              <h2 className="display mb-5 text-[1.75rem] md:text-4xl">About us</h2>
              <div className="max-w-[64ch] space-y-3 text-lg leading-relaxed text-ink-700">{lines(op.description).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
          <aside className="h-fit space-y-8 lg:border-l lg:border-ink-300 lg:pl-10">
            {op.cancellation_policy && (
              <div>
                <h3 className="mb-2 text-lg">Cancellation policy</h3>
                <p className="whitespace-pre-line text-ink-700">{op.cancellation_policy}</p>
              </div>
            )}
            <div className="space-y-1 text-ink-700">
              <h3 className="mb-2 text-lg">Contact</h3>
              {op.contact_phone && <a href={`tel:${op.contact_phone}`} className="block py-1 hover:underline">{op.contact_phone}</a>}
              {op.public_email && <a href={`mailto:${op.public_email}`} className="block py-1 hover:underline">{op.public_email}</a>}
              {op.line_id && (line
                ? <a href={line} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 py-1 hover:underline"><IconChat className="size-4" /> LINE: {op.line_id}</a>
                : <p className="py-1">LINE: {op.line_id}</p>)}
              {safeExternalUrl(op.website) && <a href={safeExternalUrl(op.website)!} target="_blank" rel="noopener noreferrer nofollow" className="block py-1 underline underline-offset-[3px]">{op.website!.replace(/^https?:\/\//, "")}</a>}
            </div>
          </aside>
        </div></section>
      )}
    </>
  );
}
