import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookForm } from "@/components/site/book-form";
import { TrackEvent } from "@/components/site/analytics";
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
    : !payments.card && !payments.promptpay ? "Online payment isn't set up for this operator yet — please contact them directly."
    : null;

  return (
    <div className="container-page max-w-5xl py-8 sm:py-12">
      <Link href={`/${op.slug}/${tour.slug}`} className="text-sm text-ink-500 hover:text-ink-900">← Change date or guests</Link>
      {!problem && <TrackEvent event="InitiateCheckout" params={{ content_ids: [tour.id], content_name: tour.title, value: total, currency: "THB", num_items: guests }} />}
      <h1 className="mb-8 mt-3 text-3xl sm:text-4xl">Complete your booking</h1>
      <div className="grid gap-8 md:grid-cols-[1fr_1.3fr]">
        <aside className="h-fit space-y-4 md:sticky md:top-24 md:order-2">
          <div className="card overflow-hidden">
            <StorageImage path={tour.images[0]?.storage_path} alt={tour.title} about={`${tour.category ?? ""} ${tour.title}`} className="aspect-[16/9]" />
            <div className="space-y-2 p-5 text-sm">
              <p className="font-display text-xl text-ink-950">{tour.title}</p>
              <p className="text-ink-700">{formatDay(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
              <p className="text-ink-700">{guestsLabel(adults, children)}</p>
              {tour.duration_text && <p className="text-ink-500">{tour.duration_text}</p>}
              <div className="space-y-1 border-t border-ink-100 pt-3">
                <p className="flex justify-between"><span>{adults} × adult</span><span>{formatTHB(adults * Number(tour.price_thb))}</span></p>
                {children > 0 && <p className="flex justify-between"><span>{children} × child</span><span>{formatTHB(children * Number(tour.child_price_thb ?? tour.price_thb))}</span></p>}
                <p className="flex justify-between pt-2 text-base font-semibold text-ink-950"><span>Total</span><span>{formatTHB(total)}</span></p>
              </div>
            </div>
          </div>
          {op.cancellation_policy && <p className="card p-4 text-xs whitespace-pre-line text-ink-500"><strong className="text-ink-700">Cancellation: </strong>{op.cancellation_policy}</p>}
          {op.is_demo && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Demo operator — use Stripe test cards only. Do not pay real money.</p>}
        </aside>
        <div className="card p-5 sm:p-7 md:order-1">
          {problem ? (
            <div className="space-y-4">
              <p className="text-ink-700">{problem}</p>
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
