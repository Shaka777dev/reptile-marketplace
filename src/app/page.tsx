import Link from "next/link";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { OperatorLogo } from "@/components/site/operator-logo";
import { PlatformFooter, PlatformHeader } from "@/components/site/platform-chrome";
import { IconCheck, IconWhatsApp } from "@/components/ui/icons";
import { PLANS } from "@/config/pricing";
import { whatsappLink } from "@/config/site";
import { getTranslator } from "@/lib/lang";
import { getFeaturedOperators } from "@/lib/queries";

export const dynamic = "force-dynamic"; // language comes from a cookie

/** A small, hand-built picture of an operator's booking page (no screenshot needed). */
function BookingPagePreview({ tr }: { tr: (t: string, v?: Record<string, string | number>) => string }) {
  const days = Array.from({ length: 14 }, (_, i) => i + 8);
  return (
    <div className="relative mx-auto w-full max-w-sm" style={{ ["--brand" as string]: "#2e6f73" }}>
      <p className="note absolute -left-2 -top-9 rotate-[-4deg] text-lg sm:-left-16">{tr("this could be your page")} ↘</p>
      <div className="card rotate-[1.5deg] overflow-hidden">
        <div className="pakama h-24 border-b-2 border-ink-950" />
        <div className="space-y-4 p-5">
          <div className="-mt-12 flex items-end gap-3">
            <span className="flex size-14 items-center justify-center rounded-xl border-2 border-ink-950 bg-paper font-display text-xl">KT</span>
            <div className="pb-1"><p className="font-display text-lg leading-tight">Koh Tao Divers</p><p className="text-xs text-ink-500">Koh Tao · Surat Thani</p></div>
          </div>
          <div className="rounded-xl border border-ink-300 p-3">
            <p className="font-semibold">Two-dive morning trip</p>
            <p className="text-xs text-ink-500">07:30–12:30 · from ฿2,200</p>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
              {days.map((d) => (
                <span key={d} className={`rounded-md py-1 ${d === 15 ? "bg-brand font-semibold text-white" : d === 11 || d === 18 ? "text-ink-300 line-through" : "bg-brand-soft"}`}>{d}</span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm"><span className="font-semibold">฿4,400</span> <span className="text-ink-500">· 2 adults</span></span>
            <span className="btn btn-primary btn-sm pointer-events-none">{tr("Book & pay")}</span>
          </div>
        </div>
      </div>
      <span className="stamp absolute -bottom-5 -right-2 bg-paper text-sm sm:-right-8" style={{ ["--stamp" as string]: "#3b6b4e" }}>
        <IconCheck className="size-4" /> {tr("Paid · ฿4,400")}
      </span>
    </div>
  );
}

export default async function Home() {
  const [{ lang, tr }, operators] = await Promise.all([getTranslator(), getFeaturedOperators()]);
  const wa = whatsappLink("Hi, I run tours in Thailand and I'm interested in your booking system.");

  const steps = [
    [tr("We set up your page"), tr("Your tours, prices, photos and calendar. We do it with you, in Thai or English.")],
    [tr("Connect your payments"), tr("Your own Stripe account for cards, and your PromptPay number. Money goes straight to you.")],
    [tr("Share one link"), tr("Put it on Facebook, Google Maps, LINE or Klook. Tourists pick a date, pay, and get an email.")],
    [tr("Run your day"), tr("Every booking and guest list is in your dashboard, on your phone.")],
  ];
  const gets = [
    tr("Your own booking page with your logo, colours and tours"),
    tr("Card, Apple Pay, Google Pay, Alipay and WeChat Pay, in the tourist's own currency"),
    tr("PromptPay QR for Thai customers"),
    tr("Daily spots and closed days, so you never overbook"),
    tr("Automatic email confirmations for you and your guests"),
    tr("A dashboard in Thai or English"),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <PlatformHeader lang={lang} />

      {/* Hero */}
      <section className="container-page grid items-center gap-16 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <div className="reveal space-y-7">
          <p className="eyebrow text-lg">{tr("For tour operators in Thailand")}</p>
          <h1 className="text-[2.6rem] leading-[1.05] sm:text-6xl">
            {tr("Your tours, booked and")} <span className="scribble">{tr("paid")}</span> {tr("online.")}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-ink-700">
            {tr("A booking page for your business with a live calendar. Tourists pay by card or PromptPay, and the money goes straight into your account.")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/join" className="btn btn-primary px-6 py-3 text-base">{tr("Get your booking page")}</Link>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary px-6 py-3 text-base"><IconWhatsApp className="size-4 text-jungle-600" /> {tr("WhatsApp us")}</a>}
          </div>
          <p className="text-sm text-ink-500">{tr("Free to start: no monthly fee, just {rate}% when you get paid.", { rate: PLANS.starter.rate })} <Link href="/pricing" className="font-medium text-ink-900 underline decoration-turmeric-500 decoration-2 underline-offset-4">{tr("See pricing")}</Link></p>
        </div>
        <BookingPagePreview tr={tr} />
      </section>

      {/* The money line */}
      <section className="bg-ink-950 text-sand-100">
        <div className="container-page grid items-center gap-8 py-14 md:grid-cols-[1fr_auto_1fr]">
          <div>
            <p className="font-hand text-turmeric-500">{tr("Big booking websites")}</p>
            <p className="font-display text-5xl text-sand-50 sm:text-6xl">20–30%</p>
            <p className="mt-1 text-sm text-sand-200/70">{tr("taken from every booking")}</p>
          </div>
          <span className="hidden font-display text-4xl text-turmeric-500 md:block">→</span>
          <div>
            <p className="font-hand text-turmeric-500">{tr("Your own booking page")}</p>
            <p className="font-display text-5xl text-turmeric-500 sm:text-6xl">{PLANS.starter.rate}%</p>
            <p className="mt-1 text-sm text-sand-200/70">{tr("only when a customer has paid. No monthly fee.")}</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-20">
        <div className="mb-12 max-w-2xl space-y-3">
          <p className="eyebrow">{tr("How it works")}</p>
          <h2 className="text-3xl sm:text-4xl">{tr("Up and running in days, not months.")}</h2>
        </div>
        <ol className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {steps.map(([title, text], i) => (
            <li key={title} className="relative">
              <span className="font-display text-6xl leading-none text-brand">{i + 1}</span>
              {i < steps.length - 1 && <span aria-hidden="true" className="absolute left-14 right-2 top-8 hidden border-t-2 border-dashed border-ink-300 lg:block" />}
              <h3 className="mt-3 font-sans text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What you get */}
      <section className="container-page pb-20">
        <div className="grid gap-10 rounded-3xl border-2 border-ink-950 bg-paper p-8 sm:p-12 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4">
            <h2 className="text-3xl sm:text-4xl">{tr("Everything a small tour business needs. Nothing it doesn't.")}</h2>
            <p className="text-ink-700">{tr("Built with tour operators in Phuket, Krabi and Koh Tao in mind: diving, snorkelling, boats, fishing, elephants and more.")}</p>
            <span className="stamp mt-2" style={{ ["--stamp" as string]: "#2e3a6e" }}>{tr("We never hold your money")}</span>
          </div>
          <ul className="grid content-start gap-x-8 gap-y-4 sm:grid-cols-2">
            {gets.map((g) => (
              <li key={g} className="flex gap-3 text-sm leading-relaxed">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-turmeric-100 text-chili-600"><IconCheck className="size-3.5" /></span>
                {g}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {operators.length > 0 && (
        <section className="container-page pb-20">
          <h2 className="mb-6 text-2xl sm:text-3xl">{tr("Book with our operators")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {operators.map((o) => (
              <Link key={o.id} href={`/${o.slug}`} style={{ ["--brand" as string]: o.brand_color }} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
                <OperatorLogo operator={o} size={52} />
                <div className="min-w-0"><p className="truncate font-semibold group-hover:text-brand">{o.name}</p><p className="truncate text-sm text-ink-500">{o.location}</p></div>
                <span className="ml-auto text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand">→</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Contact */}
      <section id="contact" className="bg-turmeric-100/70">
        <div className="container-page grid max-w-5xl gap-10 py-20 md:grid-cols-[1fr_1.3fr]">
          <div className="space-y-4">
            <h2 className="text-3xl sm:text-4xl">{tr("Let's talk.")}</h2>
            <p className="text-ink-700">{tr("Licensed tour operators can apply online in 3 minutes. Got a question first? Send us a message and we'll reply in Thai or English.")}</p>
            <Link href="/join" className="btn btn-primary">{tr("Apply online")}</Link>
            <p className="note pt-2 text-lg">{tr("Real people, based in Bangkok.")}</p>
          </div>
          <div className="card p-6 sm:p-8"><EnquiryForm lang={lang} /></div>
        </div>
      </section>

      <PlatformFooter lang={lang} />
    </div>
  );
}
