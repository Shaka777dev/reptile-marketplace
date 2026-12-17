import type { Metadata } from "next";
import Link from "next/link";
import { IconCheck } from "@/components/ui/icons";
import { AD_WINDOW_DAYS, GROWTH_RATE, INVOICE_DUE_DAYS, PLANS, PRO_BREAK_EVEN_THB } from "@/config/pricing";
import { siteConfig, whatsappLink } from "@/config/site";
import { getTranslator } from "@/lib/lang";
import { LangSwitch } from "@/components/ui/lang-switch";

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

export default async function PricingPage() {
  const { lang, tr } = await getTranslator();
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
          <div className="flex items-center gap-2"><LangSwitch lang={lang} /><Link href="/login" className="btn btn-ghost btn-sm">{tr("Operator login")}</Link></div>
        </div>
      </header>

      <section className="container-page max-w-5xl py-14 text-center sm:py-20">
        <p className="eyebrow mb-3">{tr("Pricing")}</p>
        <h1 className="text-4xl sm:text-5xl">{tr("Pay when you get paid.")}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-700">
          {tr("No setup fee and no contract. Start free and only pay a small fee on bookings that are paid. Bookings from Klook and other websites typically cost 20–30%. Yours cost {rate}% or less.", { rate: PLANS.starter.rate })}
        </p>
      </section>

      <section className="container-page grid max-w-5xl gap-6 pb-12 md:grid-cols-3">
        <div className="card flex flex-col p-6">
          <h2 className="text-2xl">{PLANS.starter.name}</h2>
          <p className="mt-1 text-sm text-ink-500">{tr(PLANS.starter.blurb)}</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{PLANS.starter.rate}%</span> <span className="text-ink-500">{tr("per paid booking")}</span></p>
          <p className="text-sm text-ink-500">{tr("฿0 a month")}</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            {included.map((t) => <li key={t} className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr(t)}</li>)}
          </ul>
        </div>

        <div className="card flex flex-col p-6 ring-2 ring-brand">
          <p className="eyebrow mb-1">{tr("Best for busy operators")}</p>
          <h2 className="text-2xl">{PLANS.pro.name}</h2>
          <p className="mt-1 text-sm text-ink-500">{tr(PLANS.pro.blurb)}</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{PLANS.pro.rate}%</span> <span className="text-ink-500">{tr("per paid booking")}</span></p>
          <p className="text-sm text-ink-500">{tr("+ {fee} a month", { fee: thb(PLANS.pro.monthlyFee) })}</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("Everything in Starter")}</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("Priority support on WhatsApp and LINE")}</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("Cheaper than Starter once you sell more than about {amount} a month online", { amount: thb(PRO_BREAK_EVEN_THB) })}</li>
          </ul>
        </div>

        <div className="card flex flex-col p-6">
          <p className="eyebrow mb-1">{tr("Add-on")}</p>
          <h2 className="text-2xl">{tr("Growth")}</h2>
          <p className="mt-1 text-sm text-ink-500">{tr("We advertise your tours to tourists on Facebook and Google.")}</p>
          <p className="mt-5"><span className="text-4xl font-semibold">{GROWTH_RATE}%</span> <span className="text-ink-500">{tr("only on bookings our ads bring you")}</span></p>
          <p className="text-sm text-ink-500">{tr("We pay for the ads")}</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("No cost unless a customer from our ads books and pays")}</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("Every booking from our ads is marked in your dashboard")}</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("Your other bookings stay at your plan rate")}</li>
            <li className="flex gap-2"><IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />{tr("About half what the big booking websites charge")}</li>
          </ul>
        </div>
      </section>

      <section className="container-page max-w-3xl pb-14">
        <h2 className="mb-4 text-2xl">{tr("What would I pay?")}</h2>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="border-b border-ink-100 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr><th className="p-4">{tr("Your online sales per month")}</th><th className="p-4 text-right">{PLANS.starter.name}</th><th className="p-4 text-right">{PLANS.pro.name}</th></tr>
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
        <p className="mt-3 text-xs text-ink-500">{tr("Card and PromptPay processing fees are charged separately by the payment provider (for example Stripe). The cheaper plan for each level is highlighted.")}</p>
      </section>

      <section className="container-page max-w-3xl space-y-5 pb-20">
        <h2 className="text-2xl">{tr("Questions")}</h2>
        {[
          [tr("Do I pay anything if I get no bookings?"), tr("No. On {plan} you only pay when a customer has paid you.", { plan: PLANS.starter.name })],
          [tr("How do I pay you?"), tr("You get one invoice at the start of each month for the month before, payable within {days} days by PromptPay. Scan the QR code in your dashboard.", { days: INVOICE_DUE_DAYS })],
          [tr("What counts as a booking from your ads?"), tr("A booking made within {days} days of a customer clicking an ad we paid for. Bookings from your own Facebook page, Google listing, hotels, Klook or repeat customers are always at your plan rate.", { days: AD_WINDOW_DAYS })],
          [tr("What about refunds?"), tr("If you refund a booking in full before it's invoiced, there's no fee on it.")],
          [tr("Can I change plans?"), tr("Yes, any time. Message us and we'll switch you from the next booking.")],
          [tr("What do I need to join?"), tr("A valid tourism licence and insurance for your activities in Thailand.")],
        ].map(([q, a]) => (
          <div key={q} className="card p-5">
            <h3 className="font-sans text-base font-semibold">{q}</h3>
            <p className="mt-1 text-sm text-ink-700">{a}</p>
          </div>
        ))}
        <div className="flex flex-wrap gap-3 pt-4">
          <Link href="/join" className="btn btn-primary px-6 py-3 text-base">{tr("Get your booking page")}</Link>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary px-6 py-3 text-base">{tr("WhatsApp us")}</a>}
        </div>
        <p className="pt-2 text-xs text-ink-500">{tr("Full details in our")} <Link href="/legal/operator-terms" className="underline">{tr("operator terms")}</Link>.</p>
      </section>
    </div>
  );
}
