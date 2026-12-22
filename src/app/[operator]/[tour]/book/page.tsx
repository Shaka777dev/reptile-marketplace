import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookForm } from "@/components/site/book-form";
import { TrackEvent } from "@/components/site/analytics";
import { BackLink } from "@/components/ui/back-link";
import { StorageImage } from "@/components/site/tour-image";
import { formatDay, formatTHB, guestsLabel } from "@/lib/format";
import { getAvailability, getOperatorBySlug, getOperatorPaused, getPaymentOptions, getTour } from "@/lib/queries";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ operator: string; tour: string }>; searchParams: Promise<{ date?: string; adults?: string; children?: string }> };

export default async function BookPage({ params, searchParams }: Props) {
  const p = await params;
  const sp = await searchParams;
  const op = await getOperatorBySlug(p.operator);
  if (!op) notFound();
  const tour = await getTour(op.id, p.tour);
  if (!tour) notFound();

  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : null;
  const adults = Math.max(1, Math.min(100, Number(sp.adults) || 1));
  const children = Math.max(0, Math.min(100, Number(sp.children) || 0));
  if (!date) redirect(`/${op.slug}/${tour.slug}`);

  const [[day], payments, paused] = await Promise.all([getAvailability(tour.id, date, date), getPaymentOptions(op.id), getOperatorPaused(op.id)]);
  const guests = adults + children;
  const total = adults * Number(tour.price_thb) + children * Number(tour.child_price_thb ?? tour.price_thb);
  const problem = paused ? `Online booking is temporarily unavailable. Please contact ${op.name} directly to book.`
    : !day?.bookable ? "Sorry, this date is no longer available."
    : day.spots_left < guests ? `Only ${day.spots_left} spots left on this date.`
    : guests > tour.max_guests_per_booking ? `The maximum group size is ${tour.max_guests_per_booking}.`
    : guests < tour.min_guests ? `This tour needs at least ${tour.min_guests} guests.`
    : !payments.card && !payments.promptpay ? "Online payment isn't set up for this operator yet. Please contact them directly."
    : null;

  return (
    <div className="container-page max-w-[1120px] pt-6 pb-24 sm:pt-10">
      <BackLink href={`/${op.slug}/${tour.slug}`}>Change date or guests</BackLink>
      {!problem && <TrackEvent event="InitiateCheckout" params={{ content_ids: [tour.id], content_name: tour.title, value: total, currency: "THB", num_items: guests }} />}
      <h1 className="mt-4 mb-10 text-[2.4rem] md:text-5xl">Complete your booking</h1>
      <div className="grid gap-x-16 gap-y-10 md:grid-cols-[1.35fr_1fr]">
        <aside className="h-fit space-y-4 md:sticky md:top-[104px] md:order-2">
          <div className="card overflow-hidden">
            <StorageImage path={tour.images[0]?.storage_path} alt={tour.title} className="hidden aspect-[16/9] md:block" />
            <div className="space-y-1.5 p-5 text-[15px]">
              <p className="text-xl font-semibold leading-snug tracking-[-0.01em] text-ink-950">{tour.title}</p>
              <p className="text-ink-700">{formatDay(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
              <p className="text-ink-700">{guestsLabel(adults, children)}</p>
              {tour.duration_text && <p className="text-ink-500">{tour.duration_text}</p>}
              <div className="nums mt-4 space-y-1.5 border-t border-ink-100 pt-4">
                <p className="flex justify-between"><span>{adults} × adult</span><span>{formatTHB(adults * Number(tour.price_thb))}</span></p>
                {children > 0 && <p className="flex justify-between"><span>{children} × child</span><span>{formatTHB(children * Number(tour.child_price_thb ?? tour.price_thb))}</span></p>}
                <p className="flex justify-between pt-2 text-lg font-semibold text-ink-950"><span>Total</span><span>{formatTHB(total)}</span></p>
              </div>
            </div>
          </div>
          {op.cancellation_policy && <div className="text-[15px] text-ink-700"><h2 className="text-[15px] tracking-normal">Cancellation policy</h2><p className="mt-1 whitespace-pre-line">{op.cancellation_policy}</p></div>}
          {op.is_demo && <p className="note note-wait">Demo operator. Use Stripe test cards only, and do not pay real money.</p>}
        </aside>
        <div className={problem ? "order-first" : "md:order-1"}>
          {problem ? (
            <div className="space-y-4">
              <p className="text-lg text-ink-700">{problem}</p>
              <Link href={`/${op.slug}/${tour.slug}`} className="btn btn-primary">Choose another date</Link>
            </div>
          ) : (
            <BookForm tourId={tour.id} date={date} adults={adults} children={children} card={payments.card} promptpay={payments.promptpay} total={formatTHB(total)} />
          )}
        </div>
      </div>
    </div>
  );
}
