import type { Metadata } from "next";
import Link from "next/link";
import { CostSlider } from "@/components/home/cost-slider";
import { PageShell } from "@/components/site/chrome";
import { IconCheck } from "@/components/ui/icons";
import { AD_WINDOW_DAYS, GROWTH_RATE, INVOICE_DUE_DAYS, PLANS, PRO_BREAK_EVEN_THB } from "@/config/pricing";
import { siteConfig, whatsappLink } from "@/config/site";
import { getTranslator } from "@/lib/lang";

export const metadata: Metadata = {
  title: `Pricing, ${siteConfig.name}`,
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
const thb = (n: number) => `฿${n.toLocaleString("en-US")}`;
function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-7 space-y-3">
      {items.map((t) => <li key={t} className="flex gap-3 text-ink-700"><IconCheck className="mt-1 size-4 shrink-0 text-cobalt" />{t}</li>)}
    </ul>
  );
}
const BIG = "nums text-7xl font-semibold leading-none tracking-[-0.045em] text-ink-950 md:text-8xl";

export default async function PricingPage() {
    const { lang, tr } = await getTranslator();
    const wa = whatsappLink("Hi, I run tours in Thailand and I'd like to know more about your pricing.");
    const questions: [string, string][] = [
        [tr("Do I pay anything if I get no bookings?"), tr("No. On {plan} you only pay when a customer has paid you.", { plan: PLANS.starter.name })],
        [tr("How do I pay you?"), tr("You get one invoice at the start of each month for the month before, payable within {days} days by PromptPay. Scan the QR code in your dashboard.", { days: INVOICE_DUE_DAYS })],
        [tr("What counts as a booking from your ads?"), tr("A booking made within {days} days of a customer clicking an ad we paid for. Bookings from your own Facebook page, Google listing, hotels, other websites or repeat customers are always at your plan rate.", { days: AD_WINDOW_DAYS })],
        [tr("What about refunds?"), tr("If you refund a booking in full before it's invoiced, there's no fee on it.")],
        [tr("Can I change plans?"), tr("Yes, any time. Message us and we'll switch you from the next booking.")],
        [tr("What do I need to join?"), tr("A valid tourism licence and insurance for your activities in Thailand.")],
    ];
    return (
      <PageShell name={siteConfig.name} lang={lang} title={tr("Pay when you get paid.")} activity="market" lead={tr("No setup fee and no contract. Start free, then pay {rate}% only when a customer has paid you.", { rate: PLANS.starter.rate })}>
        <section className="container-page grid gap-y-14 py-16 md:grid-cols-2 md:py-24">
          <div className="md:pr-14">
            <h2 className="text-2xl">{PLANS.starter.name}</h2>
            <p className="mt-1 text-ink-700">{tr(PLANS.starter.blurb)}</p>
            <p className="mt-8 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className={BIG}>{PLANS.starter.rate}%</span>{" "}
              <span className="text-lg leading-snug">{tr("per paid booking")}<br />{tr("฿0 a month")}</span>
            </p>
            <Points items={included.map((t) => tr(t))} />
          </div>
          <div className="border-ink-300 max-md:border-t max-md:pt-14 md:border-l md:pl-14">
            <h2 className="text-2xl">{PLANS.pro.name}</h2>
            <p className="mt-1 text-ink-700">{tr(PLANS.pro.blurb)}</p>
            <p className="mt-8 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className={BIG}>{PLANS.pro.rate}%</span>{" "}
              <span className="text-lg leading-snug">{tr("per paid booking")}<br />{tr("+ {fee} a month", { fee: thb(PLANS.pro.monthlyFee) })}</span>
            </p>
            <Points items={[tr("Everything in Starter"), tr("Priority support on WhatsApp and LINE"), tr("Cheaper than Starter once you sell more than about {amount} a month online", { amount: thb(PRO_BREAK_EVEN_THB) })]} />
          </div>
        </section>
        <CostSlider lang={lang} starter={PLANS.starter} pro={PLANS.pro} />
        <section className="container-page grid gap-x-16 gap-y-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <h2 className="text-3xl md:text-[2.5rem]">{tr("Growth")} <span className="text-lg font-normal tracking-normal text-ink-500">({tr("Add-on")})</span></h2>
            <p className="mt-4 max-w-[44ch] text-lg text-ink-700">{tr("We advertise your tours to tourists on Facebook and Google.")} {tr("We pay for the ads")}.</p>
          </div>
          <div>
            <p className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className={BIG}>{GROWTH_RATE}%</span>{" "}
              <span className="max-w-[16ch] text-lg leading-snug">{tr("only on bookings our ads bring you")}</span>
            </p>
            <Points items={["No cost unless a customer from our ads books and pays", "Every booking from our ads is marked in your dashboard", "Your other bookings stay at your plan rate"].map((t) => tr(t))} />
          </div>
        </section>
        <section className="border-t border-ink-100">
          <div className="container-page py-16 md:py-24">
            <h2 className="text-3xl md:text-[2.5rem]">{tr("Questions")}</h2>
            <dl className="mt-10 grid gap-x-16 gap-y-10 md:grid-cols-2">
              {questions.map(([q, a]) => (
                <div key={q}>
                  <dt className="text-lg font-semibold text-ink-950">{q}</dt>
                  <dd className="mt-2 max-w-[60ch] text-ink-700">{a}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-12 text-[15px] text-ink-500">
              {tr("Payment provider fees (for example Stripe) are charged separately.")}{" "}
              {tr("Full details in our")}{" "}<Link href="/legal/operator-terms" className="link">{tr("operator terms")}</Link>.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/join" className="btn btn-primary px-6 py-3.5 text-base">{tr("Get your booking page")}</Link>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary px-6 py-3.5 text-base">{tr("WhatsApp us")}</a>}
            </div>
          </div>
        </section>
      </PageShell>
    );
}
