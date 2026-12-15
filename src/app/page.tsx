import Link from "next/link";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { OperatorLogo } from "@/components/site/operator-logo";
import { IconCalendar, IconCard, IconCheck, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { PLANS } from "@/config/pricing";
import { siteConfig, whatsappLink } from "@/config/site";
import { getFeaturedOperators } from "@/lib/queries";

export const revalidate = 300; // cached; refreshed every 5 min and whenever an operator changes

const features = [
  { icon: IconCalendar, title: "Your own booking page", text: "A page with your logo, colours, tours and a live calendar. Share one link on Facebook, Google, Klook or your website." },
  { icon: IconCard, title: "Tourists pay how they like", text: "Visa, Mastercard, Apple Pay, Google Pay, Alipay and WeChat Pay in their own currency — plus PromptPay for Thai customers." },
  { icon: IconShield, title: "Money goes straight to you", text: "Payments land in your own Stripe or bank account. We never hold your money." },
  { icon: IconCheck, title: "No more overbooking", text: "Set daily capacity and closed days. Bookings confirm automatically the moment a customer pays." },
];

export default async function Home() {
  const operators = await getFeaturedOperators();
  const wa = whatsappLink("Hi, I run tours in Thailand and I'm interested in your booking system.");
  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <span className="font-display text-xl">{siteConfig.name}</span>
          <nav className="flex items-center gap-1">
            <Link href="/pricing" className="btn btn-ghost btn-sm">Pricing</Link>
            <Link href="/login" className="btn btn-ghost btn-sm">Operator login</Link>
          </nav>
        </div>
      </header>

      <section className="container-page grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div className="reveal space-y-6">
          <p className="eyebrow">For tour operators in Thailand</p>
          <h1 className="text-4xl leading-[1.05] sm:text-6xl">Take bookings and payments from tourists — without the hassle.</h1>
          <p className="max-w-xl text-lg text-ink-700">{siteConfig.description}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/join" className="btn btn-primary px-6 py-3 text-base">Get your booking page</Link>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary px-6 py-3 text-base"><IconWhatsApp className="size-4 text-emerald-600" /> WhatsApp us</a>}
          </div>
          <p className="text-sm text-ink-500">Free to start: no monthly fee, just {PLANS.starter.rate}% when you get paid. <Link href="/pricing" className="underline">See pricing</Link></p>
        </div>
        <div className="card space-y-4 p-6">
          <p className="text-sm font-semibold">How it works</p>
          <ol className="space-y-3 text-sm text-ink-700">
            <li><strong className="text-ink-950">1.</strong> We set up your page with your tours, prices and calendar.</li>
            <li><strong className="text-ink-950">2.</strong> You connect your Stripe account (cards) and PromptPay.</li>
            <li><strong className="text-ink-950">3.</strong> Share your link. Tourists pick a date, pay, and get confirmation by email.</li>
            <li><strong className="text-ink-950">4.</strong> You see every booking and guest list in your dashboard.</li>
          </ol>
        </div>
      </section>

      <section className="container-page grid gap-5 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-6">
            <div className="mb-3 inline-flex rounded-xl bg-brand-soft p-2.5 text-brand"><Icon /></div>
            <h2 className="mb-1.5 font-sans text-base font-semibold">{title}</h2>
            <p className="text-sm leading-relaxed text-ink-500">{text}</p>
          </div>
        ))}
      </section>

      {operators.length > 0 && (
        <section className="container-page pb-16">
          <h2 className="mb-5 text-2xl">Book with our operators</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {operators.map((o) => (
              <Link key={o.id} href={`/${o.slug}`} style={{ ["--brand" as string]: o.brand_color }} className="card flex items-center gap-4 p-4 transition hover:shadow-md">
                <OperatorLogo operator={o} size={48} />
                <div className="min-w-0"><p className="truncate font-medium">{o.name}</p><p className="truncate text-sm text-ink-500">{o.location}</p></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section id="contact" className="container-page grid max-w-5xl gap-10 pb-24 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-3">
          <h2 className="text-3xl">Get your booking page</h2>
          <p className="text-ink-700">Licensed tour operators can <Link href="/join" className="underline">apply online in 3 minutes</Link>. Got a question first? Send us a message.</p>
        </div>
        <div className="card p-6"><EnquiryForm /></div>
      </section>

      <footer className="border-t border-ink-100 bg-white">
        <div className="container-page flex flex-wrap justify-between gap-3 py-8 text-xs text-ink-500">
          <p>© {new Date().getFullYear()} {siteConfig.name}</p>
          <p className="flex gap-4"><Link href="/legal/booking-terms">Booking terms</Link><Link href="/legal/privacy">Privacy</Link><Link href="/legal/operator-terms">Operator terms</Link></p>
        </div>
      </footer>
    </div>
  );
}
