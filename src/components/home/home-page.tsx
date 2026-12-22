"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Foot, saveLang, Shot, TopBar } from "@/components/site/chrome";
import { EnquiryForm } from "@/components/site/enquiry-form";
import type { Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import { BookingDemo } from "./booking-demo";
import { baht, COPY, fill } from "./copy";
import { CostSlider, type PlanPrice } from "./cost-slider";
import { Phrases } from "./phrases";

const CARDS = ["Visa", "Mastercard", "Apple Pay", "Google Pay", "Alipay", "WeChat Pay"];
const H2 = "text-3xl md:text-[2.5rem]";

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
        <section className="container-page pt-9 pb-20 md:pt-12 md:pb-28">
          <div className="grid items-end gap-x-16 gap-y-7 lg:grid-cols-[1.25fr_1fr]">
            {/* Room for three lines, so the page doesn't jump when the activity changes. */}
            <h1 className="flex min-h-[3.4em] leading-[1.08] max-w-[13ch] items-end text-[2.75rem] sm:text-6xl lg:text-[4.5rem] [&:lang(th)]:max-w-none [&:lang(th)]:min-h-[2.7em] [&:lang(th)]:text-[2.35rem] sm:[&:lang(th)]:text-5xl lg:[&:lang(th)]:text-[3.6rem]">
              <span><Phrases lang={lang}>{act.h1}</Phrases></span>
            </h1>
            <div>
              <p className="max-w-[52ch] text-lg text-ink-700">{c.sub}</p>
              <p className="mt-6 flex flex-wrap gap-3">
                <Link className="btn btn-primary grow px-5 py-3.5 text-base sm:grow-0 sm:px-6" href="/join">{c.apply}</Link>
                {wa && <a className="btn btn-secondary grow px-5 py-3.5 text-base sm:grow-0 sm:px-6" href={wa} target="_blank" rel="noopener noreferrer">{c.wa}</a>}
              </p>
              <p className="mt-4 text-[15px] text-ink-500">{fill(c.free, { rate: starter.rate })}</p>
            </div>
          </div>
          <div className="mt-10">
            <BookingDemo lang={lang} rate={starter.rate} activity={activity} onActivity={setActivity} />
          </div>
        </section>

        <section className="bg-porcelain py-20 md:py-28">
          <div className="container-page">
            <h2 className={`${H2} max-w-[18ch] [&:lang(th)]:max-w-none`}><Phrases lang={lang}>{c.chatH}</Phrases></h2>
            <p className="mt-4 max-w-[60ch] text-lg text-ink-700">{c.chatP}</p>
            <div className="mt-12 grid items-start gap-x-16 gap-y-14 lg:grid-cols-[1.15fr_1fr]">
              <figure>
                <figcaption className="flex items-baseline justify-between gap-4 border-b border-ink-300 pb-3"><span className="text-lg font-semibold text-ink-950">{c.now}</span><span className="text-sm text-ink-500">{c.times}</span></figcaption>
                <ol className="mt-5 space-y-2.5">
                  {c.chat.map(([time, text, me]) => (
                    <li key={time} className={`flex items-baseline gap-3 ${me ? "flex-row-reverse" : ""}`}>
                      <span className={`max-w-[78%] rounded-xl px-3.5 py-2 ${me ? "rounded-br-sm bg-cobalt-soft text-ink-950" : "rounded-bl-sm border border-ink-100 bg-white text-ink-950"}`}>{text}</span>
                      <time className="nums text-sm text-ink-500">{time}</time>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 text-lg font-semibold text-ink-950">{c.chatEnd}</p>
              </figure>
              <figure>
                <figcaption className="border-b border-ink-300 pb-3 text-lg font-semibold text-ink-950">{c.withUs}</figcaption>
                <div className="mt-5 rounded-xl border border-ink-300 bg-white p-6">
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
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {c.steps.map(([h, p], i) => (
              <li key={h} className="border-t-2 border-cobalt pt-5">
                <span className="nums text-3xl font-semibold text-cobalt" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-3 text-xl">{h}</h3>
                <p className="mt-2 text-ink-700">{p}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:grid lg:grid-cols-2">
          <Shot of="elephants" lang={lang} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[3/2] lg:aspect-auto lg:min-h-[560px]" />
          <div className="flex flex-col justify-center px-5 py-16 sm:px-8 lg:py-24 lg:pr-[max(2rem,calc((100vw-1200px)/2+2rem))] lg:pl-16">
            <h2 className={H2}><Phrases lang={lang}>{c.payH}</Phrases></h2>
            <p className="mt-4 text-lg text-ink-700">{c.payP}</p>
            <dl className="mt-10 space-y-8">
              <div>
                <dt className="text-ink-500">{c.viaStripe}</dt>
                <dd className="mt-2"><ul className="flex flex-wrap gap-x-6 gap-y-1 text-xl font-semibold text-ink-950">{CARDS.map((m) => <li key={m}>{m}</li>)}</ul></dd>
              </div>
              <div className="border-t border-ink-300 pt-8">
                <dt className="text-ink-500">{c.viaQr}</dt>
                <dd className="mt-2 text-xl font-semibold text-ink-950">PromptPay</dd>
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
            <Shot of="dive" lang={lang} sizes="(min-width: 1024px) 480px, 100vw" className="mt-8 hidden aspect-[4/3] rounded-lg lg:block" />
          </div>
          <EnquiryForm key={lang} labels={c.f} />
        </section>
      </main>
      <Foot name={name} lang={lang} year={year} />
    </div>
  );
}
