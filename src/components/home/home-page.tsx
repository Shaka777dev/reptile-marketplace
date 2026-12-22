"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Foot, saveLang, Shot, TopBar } from "@/components/site/chrome";
import { EnquiryForm } from "@/components/site/enquiry-form";
import type { Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import { ActivityPicker, BookingDemo } from "./booking-demo";
import { baht, COPY, fill } from "./copy";
import { CostSlider, type PlanPrice } from "./cost-slider";
import { Phrases } from "./phrases";

const CARDS = [["Visa", "visa.svg"], ["Mastercard", "mastercard.svg"], ["Apple Pay", "apple-pay.svg"], ["Google Pay", "google-pay.svg"], ["Alipay", "alipay.svg"], ["WeChat Pay", "wechat-pay.svg"]] as const;
const H2 = "display text-[2rem] md:text-[2.9rem]";

/** A payment logo with its name beside it. */
function PayMark({ name, file }: { name: string; file: string }) {
  return (
    <span className="flex items-center gap-2.5 text-[15px] font-medium whitespace-nowrap text-ink-950 min-[380px]:gap-3 min-[380px]:text-[17px]">
      <img src={`/images/pay/${file}`} alt="" width={57} height={36} loading="lazy" className="h-9 w-[57px] shrink-0" />
      {name}
    </span>
  );
}

export function HomePage({ name, line, starter, pro, year, operators }: { name: string; line: string | null; starter: PlanPrice; pro: PlanPrice; year: number; operators?: ReactNode }) {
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
      <TopBar name={name} lang={lang} onLang={choose} over />
      <main>
        <section className="relative isolate flex min-h-[max(600px,92svh)] flex-col justify-end bg-plum text-white">
          <Shot of="island" lang={lang} priority sizes="(max-aspect-ratio: 1/1) 75vh, 100vw" className="!absolute inset-0 -z-10"><div className="shade-hero absolute inset-0" /></Shot>
          <div className="container-page grid items-end gap-x-16 gap-y-6 pt-36 pb-10 md:pb-16 lg:grid-cols-[1.25fr_1fr]">
            <h1 className="max-w-[13ch] text-[clamp(2.3rem,11.2vw,2.75rem)] text-white sm:text-6xl lg:text-[5rem] [&:lang(th)]:max-w-none [&:lang(th)]:text-[2.35rem] sm:[&:lang(th)]:text-5xl lg:[&:lang(th)]:text-[4rem]"><Phrases lang={lang}>{c.acts.island.h1}</Phrases></h1>
            <div>
              <p className="max-w-[52ch] text-[17px] leading-relaxed md:text-lg">{c.sub}</p>
              <p className="mt-6 flex flex-wrap gap-3">
                <Link className="btn btn-primary btn-lg grow sm:grow-0" href="/join">{c.apply}</Link>
                {line ? <a className="btn btn-over btn-lg grow sm:grow-0" href={line} target="_blank" rel="noopener noreferrer">{c.line}</a>
                  : <a className="btn btn-over btn-lg grow sm:grow-0" href="#example">{c.tryIt}</a>}
              </p>
              <p className="mt-4 text-[15px]">{fill(c.free, { rate: starter.rate })}</p>
            </div>
          </div>
        </section>

        <section className="container-page overflow-x-clip py-16 md:py-28">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 md:mb-12">
            <h2 className={H2}><Phrases lang={lang}>{c.try}</Phrases></h2>
            <a href="#contact" className="link">{c.other}</a>
          </div>
          <ActivityPicker lang={lang} activity={activity} onActivity={setActivity} />
        </section>

        <section id="example" className="scroll-mt-4 bg-mist py-16 md:py-28">
          <div className="container-page">
            <h2 className={`${H2} max-w-[22ch] [&:lang(th)]:max-w-none`}><Phrases lang={lang}>{activity === "island" ? c.tryIt : act.h1}</Phrases></h2>
            <div className="mt-8 md:mt-12"><BookingDemo key={activity} lang={lang} rate={starter.rate} activity={activity} /></div>
          </div>
        </section>

        <section className="container-page py-16 md:py-28">
          <h2 className={`${H2} max-w-[20ch] [&:lang(th)]:max-w-none`}><Phrases lang={lang}>{c.chatH}</Phrases></h2>
          <p className="mt-5 max-w-[60ch] text-lg text-ink-700">{c.chatP}</p>
          <div className="mt-12 grid items-start gap-x-20 gap-y-14 lg:grid-cols-[1.15fr_1fr]">
            <figure>
              <figcaption className="flex items-baseline justify-between gap-4 border-b border-ink-300 pb-3"><span className="text-lg font-semibold text-ink-950">{c.now}</span><span className="text-sm text-ink-500">{c.times}</span></figcaption>
              <ol className="mt-6 space-y-2.5">
                {c.chat.map(([time, text, me]) => (
                  <li key={time} className={`flex items-baseline gap-3 ${me ? "flex-row-reverse" : ""}`}>
                    <span className={`max-w-[78%] rounded-xl px-3.5 py-2 text-ink-950 ${me ? "rounded-br-none bg-orchid-soft" : "rounded-bl-none bg-mist"}`}>{text}</span>
                    <time className="nums text-sm text-ink-500">{time}</time>
                  </li>
                ))}
              </ol>
              <p className="mt-7 text-lg font-semibold text-ink-950">{c.chatEnd}</p>
            </figure>
            <figure>
              <figcaption className="border-b border-ink-300 pb-3 text-lg font-semibold text-ink-950">{c.withUs}</figcaption>
              <h3 className="mt-7 text-xl text-paid">{c.got}</h3>
              <dl className="mt-4 divide-y divide-ink-100 border-y border-ink-100">
                {c.rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-6 py-3.5">
                    <dt className="text-ink-500">{k}</dt>
                    <dd className="nums text-right font-medium text-ink-950">{fill(v, { tour: act.tour, total: baht(act.price * 4) })}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-ink-700">{c.gotNote}</p>
            </figure>
          </div>
        </section>

        <section className="bg-plum text-white lg:grid lg:grid-cols-2">
          <Shot of="trek" lang={lang} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[4/3] lg:aspect-auto lg:min-h-[720px]" />
          <div className="flex flex-col justify-center px-5 py-16 sm:px-8 lg:py-24 lg:pr-[max(3rem,calc((100vw-1280px)/2+3rem))] lg:pl-20">
            <h2 className={`${H2} text-white`}><Phrases lang={lang}>{c.stepH}</Phrases></h2>
            <ol className="mt-10">
              {c.steps.map(([h, p], i) => (
                <li key={h} className="grid grid-cols-[3.25rem_1fr] border-t border-white/20 py-6">
                  <span className="display nums text-2xl text-saffron" aria-hidden="true">{i + 1}</span>
                  <div><h3 className="text-xl text-white">{h}</h3><p className="mt-1.5 text-[#e6d9e1]">{p}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="container-page grid gap-x-20 gap-y-10 py-16 md:py-28 lg:grid-cols-2">
          <div>
            <h2 className={H2}><Phrases lang={lang}>{c.payH}</Phrases></h2>
            <p className="mt-5 text-lg text-ink-700">{c.payP}</p>
          </div>
          <dl className="border-t border-ink-300">
            <div className="border-b border-ink-300 py-7">
              <dt className="text-ink-500">{c.viaStripe}</dt>
              <dd className="mt-5"><ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4">{CARDS.map(([n, f]) => <li key={n}><PayMark name={n} file={f} /></li>)}</ul></dd>
            </div>
            <div className="border-b border-ink-300 py-7">
              <dt className="text-ink-500">{c.viaQr}</dt>
              <dd className="mt-5"><PayMark name="PromptPay" file="promptpay.webp" /></dd>
            </div>
          </dl>
        </section>

        <CostSlider lang={lang} starter={starter} pro={pro} more />

        {operators && <section className="container-page pt-16 md:pt-28"><h2 className={`${H2} mb-10`}><Phrases lang={lang}>{c.ops}</Phrases></h2>{operators}</section>}

        <section className="container-page grid scroll-mt-4 gap-x-20 gap-y-10 py-16 md:py-28 lg:grid-cols-[1fr_1.2fr]" id="contact">
          <div>
            <h2 className={H2}><Phrases lang={lang}>{c.formH}</Phrases></h2>
            <p className="mt-5 max-w-[44ch] text-lg text-ink-700">{c.formP}</p>
            <Shot of="dive" lang={lang} sizes="(min-width: 1024px) 520px, 100vw" className="mt-10 hidden aspect-[4/3] rounded-md lg:block" />
          </div>
          <EnquiryForm key={lang} labels={c.f} />
        </section>

        <section className="relative isolate flex min-h-[440px] flex-col justify-end bg-plum text-white md:min-h-[560px]">
          <Shot of="elephants" lang={lang} sizes="100vw" className="!absolute inset-0 -z-10"><div className="shade-up absolute inset-0" /></Shot>
          <div className="container-page flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pt-40 pb-12 md:pb-16">
            <div>
              <h2 className={`${H2} text-white`}><Phrases lang={lang}>{c.apply}</Phrases></h2>
              <p className="mt-3 text-lg">{fill(c.free, { rate: starter.rate })}</p>
            </div>
            <Link className="btn btn-primary btn-lg" href="/join">{c.applyNow}</Link>
          </div>
        </section>
      </main>
      <Foot name={name} lang={lang} year={year} />
    </div>
  );
}
