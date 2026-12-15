import type { Metadata } from "next";
import Link from "next/link";
import { IconCheck } from "@/components/ui/icons";
import { AD_WINDOW_DAYS, GROWTH_RATE, INVOICE_DUE_DAYS, PLANS, PRO_BREAK_EVEN_THB } from "@/config/pricing";
import { siteConfig, whatsappLink } from "@/config/site";

export const metadata: Metadata = {
  title: `Pricing · ${siteConfig.name}`,
  description: `Free to start: no monthly fee, ${PLANS.starter.rate}% per paid booking. Online booking and payments for tour operators in Thailand.`,
};

const included = [
  "Your own booking page with your logo, colours and tours",
  "Live calendar with daily capacity and closed days, so no overbooking",
  "Card, Apple Pay and Google Pay (via your Stripe) plus PromptPay",
  "Money goes straight to you: we never hold it",
  "Booking dashboard, guest lists and CSV export",
  "Email confirmations for you and your customers",
];

function thb(n: number) {
  return `฿${n.toLocaleString("en-US")}`;
}

export default function PricingPage() {
  const wa = whatsappLink("Hi, I run tours in Thailand and I'd like to know more about your pricing.");
  const examples = [50_000, 200_000, 600_000].map((sales) => {
    const starter = (sales * PLANS.starter.rate) / 100;
    const pro = PLANS.pro.monthlyFee + (sales * PLANS.pro.rate) / 100;
    return { sales, starter, pro, best: pro < starter ? "pro" : "starter" };
  });

  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" className="font-display text-xl">{siteConfig.name}</Link>
          <Link href="/login" className="btn btn-ghost btn-sm">Operator login</Link>
        </div>
      </header>

      <section className="container-page max-w-5xl py-14 text-center sm:py-20">
        <p className="eyebrow mb-3">Pricing</p>
        <h1 className="text-4xl sm:text-5xl">Pay when you get paid.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-700">
          No setup fee and no contract. Start free and only pay a small fee on bookings that are paid. Bookings from Klook and other websites typically cost 20–30%. Yours cost {PLANS.starter.rate}% or less.
        </p>
      </section>

      <section className="container-page grid max-w-5xl gap-6 pb-12 md:grid-cols-3">
        <div className="card flex flex-col p-6">
          <h2 className="text-2xl">{PLANS.starter.name}</h2>
          <p className="mt-1 text-sm text-ink-500">{PLANS.starter.blurb}</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{PLANS.starter.rate}%</span> <span className="text-ink-500">per paid booking</span></p>
          <p className="text-sm text-ink-500">฿0 a month</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            {included.map((t) => <li key={t} className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{t}</li>)}
          </ul>
        </div>

        <div className="card flex flex-col p-6 ring-2 ring-brand">
          <p className="eyebrow mb-1">Best for busy operators</p>
          <h2 className="text-2xl">{PLANS.pro.name}</h2>
          <p className="mt-1 text-sm text-ink-500">{PLANS.pro.blurb}</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{PLANS.pro.rate}%</span> <span className="text-ink-500">per paid booking</span></p>
          <p className="text-sm text-ink-500">+ {thb(PLANS.pro.monthlyFee)} a month</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />Everything in Starter</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />Priority support on WhatsApp and LINE</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />Cheaper than Starter once you sell more than about {thb(PRO_BREAK_EVEN_THB)} a month online</li>
          </ul>
        </div>

        <div className="card flex flex-col p-6">
          <p className="eyebrow mb-1">Add-on</p>
          <h2 className="text-2xl">Growth</h2>
          <p className="mt-1 text-sm text-ink-500">We advertise your tours to tourists on Facebook and Google.</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{GROWTH_RATE}%</span> <span className="text-ink-500">only on bookings our ads bring you</span></p>
          <p className="text-sm text-ink-500">We pay for the ads</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />No cost unless a customer from our ads books and pays</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />Every booking from our ads is marked in your dashboard</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />Your other bookings stay at your plan rate</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />About half what the big booking websites charge</li>
          </ul>
        </div>
      </section>

      <section className="container-page max-w-3xl pb-14">
        <h2 className="mb-4 text-2xl">What would I pay?</h2>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="border-b border-ink-100 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr><th className="p-4">Your online sales per month</th><th className="p-4 text-right">{PLANS.starter.name}</th><th className="p-4 text-right">{PLANS.pro.name}</th></tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {examples.map((e) => (
                <tr key={e.sales}>
                  <td className="p-4">{thb(e.sales)}</td>
                  <td className={`p-4 text-right ${e.best === "starter" ? "font-semibold text-brand" : ""}`}>{thb(e.starter)}</td>
                  <td className={`p-4 text-right ${e.best === "pro" ? "font-semibold text-brand" : ""}`}>{thb(e.pro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink-500">Card and PromptPay processing fees are charged separately by the payment provider (for example Stripe). The cheaper plan for each level is highlighted.</p>
      </section>

      <section className="container-page max-w-3xl space-y-5 pb-20">
        <h2 className="text-2xl">Questions</h2>
        {[
          ["Do I pay anything if I get no bookings?", `No. On ${PLANS.starter.name} you only pay when a customer has paid you.`],
          ["How do I pay you?", `You get one invoice at the start of each month for the month before, payable within ${INVOICE_DUE_DAYS} days by PromptPay. Scan the QR code in your dashboard.`],
          ["What counts as a booking from your ads?", `A booking made within ${AD_WINDOW_DAYS} days of a customer clicking an ad we paid for. Bookings from your own Facebook page, Google listing, hotels, Klook or repeat customers are always at your plan rate.`],
          ["What about refunds?", "If you refund a booking in full before it's invoiced, there's no fee on it."],
          ["Can I change plans?", "Yes, any time. Message us and we'll switch you from the next booking."],
          ["What do I need to join?", "A valid tourism licence and insurance for your activities in Thailand."],
        ].map(([q, a]) => (
          <div key={q} className="card p-5">
            <h3 className="font-sans text-base font-semibold">{q}</h3>
            <p className="mt-1 text-sm text-ink-700">{a}</p>
          </div>
        ))}
        <div className="flex flex-wrap gap-3 pt-4">
          <Link href="/#contact" className="btn btn-primary px-6 py-3 text-base">Get your booking page</Link>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary px-6 py-3 text-base">WhatsApp us</a>}
        </div>
        <p className="pt-2 text-xs text-ink-500">Full details in our <Link href="/legal/operator-terms" className="underline">operator terms</Link>.</p>
      </section>
    </div>
  );
}
