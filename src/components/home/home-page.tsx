"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Foot, saveLang, Shot, TopBar } from "@/components/site/chrome";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { GROUND, type Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import { ActivityPicker, BookingDemo } from "./booking-demo";
import { baht, COPY, fill } from "./copy";
import { CostSlider, type PlanPrice } from "./cost-slider";
import { Phrases } from "./phrases";

const CARDS = ["Visa", "Mastercard", "Apple Pay", "Google Pay", "Alipay", "WeChat Pay"];
const H2 = "display text-[2rem] md:text-[2.75rem]";

export function HomePage({ name, wa, starter, pro, year, operators }: { name: string; wa: string | null; starter: PlanPrice; pro: PlanPrice; year: number; operators?: ReactNode }) {
  // The page is cached for everyone, so the language is applied in the browser.
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    let c: string | undefined;
    try {
      c = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=(en|th)`))?.[1];
    } catch { /* cookies blocked */ }
    if (c === "th" || (!c && /^th\b/i.test(navigator.language))) setLang("th");
  }, []);
  const choose = (l: Lang) => { setLang(l); saveLang(l); };
  const c = COPY[lang];
  const [activity, setActivity] = useState<Scene>("island");
  const act = c.acts[activity];

  return (
    <div lang={lang}>
      <TopBar name={name} lang={lang} onLang={choose} />
      <main>
        <section className={`yam overflow-hidden text-ink-950 transition-colors duration-300 ${GROUND[activity]}`}>
          <div className="garland" />
          <div className="container-page grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="pt-28 pb-10 md:pt-40 lg:self-center lg:pb-16">
              {/* Room for the longest headline, so the page doesn't jump when the activity changes. */}
              <h1 className="flex min-h-[3.4em] items-end text-[2.55rem] sm:text-6xl lg:text-[3.3rem] [&:lang(th)]:min-h-[2.7em] [&:lang(th)]:text-[2.2rem] sm:[&:lang(th)]:text-5xl"><span><Phrases lang={lang}>{act.h1}</Phrases></span></h1>
              <p className="mt-5 max-w-[46ch] text-lg">{c.sub}</p>
              <p className="mt-7 flex flex-wrap gap-3">
                <Link className="btn btn-primary grow px-5 py-3.5 text-base sm:grow-0 sm:px-7" href="/join">{c.apply}</Link>
                {wa && <a className="btn btn-secondary grow border-transparent px-5 py-3.5 text-base hover:border-ink-950 sm:grow-0 sm:px-7" href={wa} target="_blank" rel="noopener noreferrer">{c.wa}</a>}
              </p>
              <p className="mt-4 text-[15px]">{fill(c.free, { rate: starter.rate })}</p>
            </div>
            <Shot of={activity} lang={lang} priority sizes="(min-width: 1024px) 600px, 100vw" className="mb-12 aspect-[4/3] rounded-2xl lg:mt-44 lg:mb-16 lg:aspect-auto lg:min-h-[420px]" />
          </div>
        </section>

        <section className="container-page pt-14 pb-20 md:pt-16 md:pb-28">
          <ActivityPicker lang={lang} activity={activity} onActivity={setActivity} />
          <div className="mt-8"><BookingDemo key={activity} lang={lang} rate={starter.rate} activity={activity} /></div>
        </section>

        <section className="yam bg-mango py-20 text-ink-950 [--yam:.028] md:py-28">
          <div className="container-page">
            <h2 className={`${H2} max-w-[20ch] [&:lang(th)]:max-w-none`}><Phrases lang={lang}>{c.chatH}</Phrases></h2>
            <p className="mt-4 max-w-[60ch] text-lg text-ink-700">{c.chatP}</p>
            <div className="mt-12 grid items-start gap-x-16 gap-y-14 lg:grid-cols-[1.15fr_1fr]">
              <figure>
                <figcaption className="flex items-baseline justify-between gap-4 border-b border-ink-300 pb-3"><span className="text-lg font-semibold text-ink-950">{c.now}</span><span className="text-sm text-ink-500">{c.times}</span></figcaption>
                <ol className="mt-5 space-y-2.5">
                  {c.chat.map(([time, text, me]) => (
                    <li key={time} className={`flex items-baseline gap-3 ${me ? "flex-row-reverse" : ""}`}>
                      <span className={`max-w-[78%] rounded-xl px-3.5 py-2 ${me ? "rounded-br-sm bg-[#a8e26f] text-ink-950" : "rounded-bl-sm border border-ink-100 bg-white text-ink-950"}`}>{text}</span>
                      <time className="nums text-sm text-ink-500">{time}</time>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 text-lg font-semibold text-ink-950">{c.chatEnd}</p>
              </figure>
              <figure>
                <figcaption className="border-b border-ink-300 pb-3 text-lg font-semibold text-ink-950">{c.withUs}</figcaption>
                <div className="mt-5 rounded-2xl border border-ink-300 bg-white p-6 sm:p-7">
                  <h3 className="text-xl text-paid">{c.got}</h3>
                  <dl className="mt-4 divide-y divide-ink-100 border-y border-ink-100">
                    {c.rows.map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-6 py-3">
                        <dt className="text-ink-500">{k}</dt>
                        <dd className="nums text-right font-medium text-ink-950">{fill(v, { tour: act.tour, total: baht(act.price * 4) })}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 text-ink-700">{c.gotNote}</p>
                </div>
              </figure>
            </div>
          </div>
        </section>

        <section className="container-page py-20 md:py-28">
          <h2 className={H2}><Phrases lang={lang}>{c.stepH}</Phrases></h2>
          <ol className="relative mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* The thread the flowers are strung on. */}
            <span aria-hidden="true" className="absolute left-0 right-[calc(25%-3rem)] top-[37px] hidden h-[3px] bg-[#5f9c3a] lg:block" />
            {c.steps.map(([h, p], i) => (
              <li key={h} className="relative grid grid-cols-[76px_1fr] gap-x-5 sm:block">
                <span className="nums grid size-[76px] place-items-center bg-[url(/images/thai/marigold-number.svg)] bg-contain text-3xl font-bold text-ink-950" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-xl sm:mt-4">{h}</h3>
                  <p className="mt-2 text-ink-700">{p}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:grid lg:grid-cols-2">
          <Shot of="elephants" lang={lang} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[3/2] lg:aspect-auto lg:min-h-[560px]" />
          <div className="yam flex flex-col justify-center bg-leaf px-5 py-16 text-ink-950 sm:px-8 lg:py-24 lg:pr-[max(2rem,calc((100vw-1200px)/2+2rem))] lg:pl-16">
            <h2 className={H2}><Phrases lang={lang}>{c.payH}</Phrases></h2>
            <p className="mt-4 text-lg">{c.payP}</p>
            <dl className="mt-9 space-y-7">
              <div>
                <dt>{c.viaStripe}</dt>
                <dd className="mt-3"><ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{CARDS.map((m) => <li key={m} className="rounded-lg bg-white px-4 py-3 text-lg font-semibold">{m}</li>)}</ul></dd>
              </div>
              <div>
                <dt>{c.viaQr}</dt>
                <dd className="mt-3 rounded-lg bg-white px-4 py-3 text-lg font-semibold">PromptPay</dd>
              </div>
            </dl>
          </div>
        </section>

        <CostSlider lang={lang} starter={starter} pro={pro} more />

        {operators && <section className="container-page pt-20 md:pt-28"><h2 className={`${H2} mb-10`}><Phrases lang={lang}>{c.ops}</Phrases></h2>{operators}</section>}

        <section className="container-page grid gap-x-16 gap-y-10 py-20 md:py-28 lg:grid-cols-[1fr_1.2fr]" id="contact">
          <div>
            <h2 className={H2}><Phrases lang={lang}>{c.formH}</Phrases></h2>
            <p className="mt-4 max-w-[44ch] text-lg text-ink-700">{c.formP}</p>
            <Shot of="market" lang={lang} sizes="480px" className="mt-10 hidden aspect-[4/3] rounded-2xl lg:block" />
          </div>
          <EnquiryForm key={lang} labels={c.f} />
        </section>
      </main>
      <Foot name={name} lang={lang} year={year} />
    </div>
  );
}
