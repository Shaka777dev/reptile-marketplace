"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Foot, Ripples, saveLang, Shore, TopBar } from "@/components/site/chrome";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { SCENES, type Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import { baht, COPY, fill } from "./copy";
import { CostSlider, type PlanPrice } from "./cost-slider";
import { LiveScene } from "./live-scene";
import { PhotoScene } from "./photo-scene";

const START = [5, 8, 12];
const METHODS = ["Visa", "Mastercard", "Apple Pay", "Google Pay", "Alipay", "WeChat Pay", "PromptPay"];
/** Everything on the homepage. The booking card is a working example: nothing is sent or paid. */
export function HomePage({ name, wa, starter, pro, year, operators }: { name: string; wa: string | null; starter: PlanPrice; pro: PlanPrice; year: number; operators?: ReactNode }) {
    // The page is cached for everyone, so the language is applied in the browser.
    const [lang, setLang] = useState<Lang>("en");
    useEffect(() => {
        let c: string | undefined;
        try {
            c = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=(en|th)`))?.[1];
        }
        catch { /* cookies blocked */ }
        if (c === "th" || (!c && /^th\b/i.test(navigator.language)))
            setLang("th");
    }, []);
    const choose = (l: Lang) => { setLang(l); saveLang(l); };
    const c = COPY[lang];
    const [activity, setActivity] = useState<Scene>("island");
    const act = c.acts[activity];
    const [taken, setTaken] = useState(START);
    const [day, setDay] = useState(0);
    const [guests, setGuests] = useState(2);
    const [paid, setPaid] = useState(0);
    const free = 12 - taken[day];
    const count = Math.min(guests, free);
    const pick = (d: number) => { setDay(d); setPaid(0); };
    const step = (n: number) => { setGuests(Math.max(1, Math.min(free, count + n))); setPaid(0); };
    const pay = () => { setTaken(taken.map((t, i) => (i === day ? t + count : t))); setPaid(count * act.price); };
    const reset = () => { setTaken(START); setDay(0); setGuests(2); setPaid(0); };
    const swap = (a: Scene) => { setActivity(a); reset(); };
    const places = { taken: taken[day], held: paid ? 0 : count, arrivals: paid > 0, label: fill(c.boat, { tour: act.tour, n: taken[day] }) };
    return <div className="hp" lang={lang}>
    <div className={`hero on-${activity}${activity === "island" ? "" : " lit"}`}>
      <Ripples />
      <TopBar name={name} lang={lang} onLang={choose} />
      <div className="wrap stage">
        <div className="say">
          <h1>{lang === "th" ? act.h1.split(" ").map((w) => <span key={w}>{w}{" "}</span>) : act.h1}</h1>
          <p className="sub">{c.sub}</p>
          <p className="acts">
            <Link className="cta" href="/join">{c.apply}</Link>
            {wa && <a className="cta alt" href={wa} target="_blank" rel="noopener noreferrer">{c.wa}</a>}
          </p>
          <p className="free">{fill(c.free, { rate: starter.rate })}</p>
        </div>
        <div className="sea">
          {activity === "island" ? <LiveScene {...places} /> : <PhotoScene key={activity} kind={activity} {...places} />}
        </div>
        <section className="desk" aria-label={c.try}>
          <h2>{c.try}</h2>
          <div className="kinds" role="group" aria-label={c.try}>
            {SCENES.map((a) => <button key={a} type="button" aria-pressed={a === activity} onClick={() => swap(a)}>{c.acts[a].tab}</button>)}
            <a href="#contact">{c.other}</a>
          </div>
          <div className="days" role="group" aria-label={c.day}>
            {c.days.map((d, i) => <button key={i} type="button" aria-pressed={i === day} onClick={() => pick(i)}>
              <b>{d}</b>
              <span>{taken[i] >= 12 ? c.full : fill(c.left, { n: 12 - taken[i] })}</span>
            </button>)}
          </div>
          {free > 0 && !paid && <div className="row">
            <span>{c.guests}</span>
            <span className="stepper">
              <button type="button" aria-label={c.less} disabled={count <= 1} onClick={() => step(-1)}>−</button>
              <output>{count}</output>
              <button type="button" aria-label={c.more} disabled={count >= free} onClick={() => step(1)}>+</button>
            </span>
          </div>}
          {free > 0 && !paid && <button type="button" className="pay" onClick={pay}>{fill(c.pay, { amount: baht(count * act.price) })}</button>}
          <div className="told" aria-live="polite">
            {paid > 0 && <>
              <p className="ok">{fill(c.paid, { amount: baht(paid) })}</p>
              <p>{fill(c.fee, { rate: starter.rate, fee: baht(paid * starter.rate / 100) })}</p>
            </>}
            {free === 0 && <p>{c.fullMsg}</p>}
            {free > 0 && !paid && <p>{fill(c.idle, { tour: act.tour, price: baht(act.price) })}</p>}
          </div>
          {(paid > 0 || free === 0) && <button type="button" className="again" onClick={reset}>{c.again}</button>}
        </section>
      </div>
      <Shore />
    </div>
    <section className="wrap vs">
      <div className="lead"><h2>{c.chatH}</h2><p>{c.chatP}</p></div>
      <figure className="chat">
        <figcaption>{c.now}<small>{c.times}</small></figcaption>
        <ol>
          {c.chat.map(([t, m, me]) => <li key={String(t)} className={me ? "me" : undefined}><span>{m}</span><time>{t}</time></li>)}
        </ol>
      </figure>
      <figure className="slip">
        <figcaption>{c.withUs}</figcaption>
        <div className="paper">
          <h3>{c.got}</h3>
          <dl>
            {c.rows.map(([k, v]) => <div key={k}>
              <dt>{k}</dt>
              <dd>{fill(v, { tour: act.tour, total: baht(act.price * 4) })}</dd>
            </div>)}
          </dl>
          <p>{c.gotNote}</p>
        </div>
      </figure>
    </section>
    <section className="ways">
      <div className="wrap">
        <h2>{c.payH}</h2>
        <ul>{METHODS.map((m) => <li key={m}>{m}</li>)}</ul>
        <p>{c.payP}</p>
      </div>
    </section>
    <section className="wrap steps">
      <h2>{c.stepH}</h2>
      <ol>{c.steps.map(([h, p]) => <li key={h}><h3>{h}</h3><p>{p}</p></li>)}</ol>
    </section>
    <CostSlider lang={lang} starter={starter} pro={pro} more />
    {operators && <section className="wrap ops"><h2>{c.ops}</h2>{operators}</section>}
    <section className="wrap ask" id="contact">
      <div>
        <h2>{c.formH}</h2>
        <p>{c.formP}</p>
        <Link className="cta" href="/join">{c.apply}</Link>
      </div>
      <EnquiryForm key={lang} labels={c.f} />
    </section>
    <Foot name={name} lang={lang} year={year} />
  </div>;
}
