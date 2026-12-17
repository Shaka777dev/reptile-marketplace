import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingWidget } from "@/components/site/booking-widget";
import { Gallery } from "@/components/site/gallery";
import { Badge } from "@/components/ui/badge";
import { IconCheck, IconClock, IconPin, IconUsers } from "@/components/ui/icons";
import { addDays, bangkokToday, formatTHB, lines, weekdayShort } from "@/lib/format";
import { getAvailability, getOperatorBySlug, getOperatorPaused, getPaymentOptions, getTour } from "@/lib/queries";
import { BookingPaused } from "@/components/site/booking-paused";
import { TrackEvent } from "@/components/site/analytics";
import { whatsappLink } from "@/config/site";
import { paymentMethodsLine } from "@/lib/format";
import { publicStorageUrl } from "@/lib/storage";

type Params = Promise<{ operator: string; tour: string }>;
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await params;
  const op = await getOperatorBySlug(p.operator);
  const tour = op ? await getTour(op.id, p.tour) : null;
  if (!op || !tour) return { title: "Not found" };
  const img = publicStorageUrl("tour-images", tour.images[0]?.storage_path);
  return { title: tour.title, description: tour.summary ?? undefined, openGraph: img ? { images: [img] } : undefined };
}

export default async function TourPage({ params }: { params: Params }) {
  const p = await params;
  const op = await getOperatorBySlug(p.operator);
  if (!op) notFound();
  const tour = await getTour(op.id, p.tour);
  const [payOptions, paused] = await Promise.all([getPaymentOptions(op.id), getOperatorPaused(op.id)]);
  const payNote = paymentMethodsLine(payOptions);
  const pausedBox = paused
    ? <BookingPaused operatorName={op.name} whatsappUrl={whatsappLink(`Hi ${op.name}, I'd like to book ${tour?.title ?? "a tour"}.`, op.whatsapp ?? "")} email={op.public_email} />
    : null;
  if (!tour) notFound();

  const today = bangkokToday();
  const initial = await getAvailability(tour.id, today, addDays(today, 62));
  const images = tour.images
    .map((i) => ({ id: i.id, url: publicStorageUrl("tour-images", i.storage_path)!, alt: i.alt_text || tour.title }))
    .filter((i) => i.url);
  const allDays = tour.operating_days.length === 7;

  return (
    <div className="container-page py-8 sm:py-12">
      <TrackEvent event="ViewContent" params={{ content_ids: [tour.id], content_name: tour.title, content_type: "product", value: Number(tour.price_thb), currency: "THB" }} />
      <nav className="mb-6 text-sm"><Link href={`/${op.slug}`} className="inline-flex items-center gap-1 rounded-full border border-ink-300 bg-paper px-3 py-1 text-ink-700 hover:border-ink-950 hover:text-ink-950">← All tours</Link></nav>
      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-3">
            {tour.category && <p className="eyebrow">{tour.category}</p>}
            <h1 className="text-4xl leading-[1.08] sm:text-5xl">{tour.title}</h1>
            {tour.summary && <p className="text-lg leading-relaxed text-ink-700">{tour.summary}</p>}
            <div className="flex flex-wrap gap-2 pt-1 text-sm text-ink-700 [&>span]:rounded-full [&>span]:border [&>span]:border-ink-300 [&>span]:bg-paper [&>span]:px-3 [&>span]:py-1">
              {tour.duration_text && <span className="inline-flex items-center gap-1.5"><IconClock className="size-4 text-brand" /> {tour.duration_text}</span>}
              <span className="inline-flex items-center gap-1.5"><IconUsers className="size-4 text-brand" /> Up to {tour.max_guests_per_booking} per booking</span>
              {tour.meeting_point && <span className="inline-flex items-center gap-1.5"><IconPin className="size-4 text-brand" /> {tour.meeting_point}</span>}
              {!allDays && <Badge>Runs {tour.operating_days.slice().sort().map((d) => weekdayShort[d]).join(", ")}</Badge>}
            </div>
          </div>

          <Gallery images={images} fallbackAlt={tour.title} />

          {/* Booking widget sits here on mobile */}
          <div className="lg:hidden">
            {pausedBox ?? (
<BookingWidget tourId={tour.id} bookUrl={`/${op.slug}/${tour.slug}/book`} today={today} initial={initial}
              price={Number(tour.price_thb)} childPrice={tour.child_price_thb != null ? Number(tour.child_price_thb) : null}
              childAgeNote={tour.child_age_note} minGuests={tour.min_guests} maxGuests={tour.max_guests_per_booking}
              payNote={payNote} />)}
          </div>

          {tour.description && (
            <section>
              <h2 className="mb-4 text-3xl">About this tour</h2>
              <div className="space-y-4 text-[17px] leading-relaxed text-ink-700">{lines(tour.description).map((l, i) => <p key={i}>{l}</p>)}</div>
            </section>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            {tour.included && (
              <section className="card p-5">
                <h3 className="mb-3 font-hand text-lg font-semibold text-brand">Included</h3>
                <ul className="space-y-2 text-sm text-ink-700">{lines(tour.included).map((l) => <li key={l} className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{l}</li>)}</ul>
              </section>
            )}
            {tour.not_included && (
              <section className="card p-5">
                <h3 className="mb-3 font-hand text-lg font-semibold text-brand">Not included</h3>
                <ul className="space-y-2 text-sm text-ink-700">{lines(tour.not_included).map((l) => <li key={l} className="flex gap-2"><span className="text-ink-300">–</span>{l}</li>)}</ul>
              </section>
            )}
            {tour.what_to_bring && (
              <section className="card p-5">
                <h3 className="mb-3 font-hand text-lg font-semibold text-brand">What to bring</h3>
                <ul className="space-y-2 text-sm text-ink-700">{lines(tour.what_to_bring).map((l) => <li key={l}>• {l}</li>)}</ul>
              </section>
            )}
            <section className="card bg-turmeric-100/60 p-5 text-sm text-ink-700">
              <h3 className="mb-3 font-hand text-lg font-semibold text-brand">Prices</h3>
              <p>Adult: <strong>{formatTHB(tour.price_thb)}</strong></p>
              <p>Child{tour.child_age_note ? ` (${tour.child_age_note})` : ""}: <strong>{formatTHB(tour.child_price_thb ?? tour.price_thb)}</strong></p>
              {op.cancellation_policy && <p className="mt-3 whitespace-pre-line text-xs text-ink-500">{op.cancellation_policy}</p>}
            </section>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24">
            {pausedBox ?? (
<BookingWidget tourId={tour.id} bookUrl={`/${op.slug}/${tour.slug}/book`} today={today} initial={initial}
              price={Number(tour.price_thb)} childPrice={tour.child_price_thb != null ? Number(tour.child_price_thb) : null}
              childAgeNote={tour.child_age_note} minGuests={tour.min_guests} maxGuests={tour.max_guests_per_booking}
              payNote={payNote} />)}
          </div>
        </aside>
      </div>
    </div>
  );
}
