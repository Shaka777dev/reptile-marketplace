"use client";
import { useState } from "react";
import { Shot } from "@/components/site/chrome";
import { IconCheck } from "@/components/ui/icons";
import { SCENES, type Photo, type Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { baht, COPY, fill } from "./copy";

const PLACES = 12;
type Guest = { name: string; n: number; by: string };
/** Made-up guests already booked on each example day. */
const BOOKED: Guest[][] = [
  [{ name: "Anna", n: 2, by: "Visa" }, { name: "Kenji", n: 2, by: "Apple Pay" }, { name: "Marta", n: 1, by: "PromptPay" }],
  [{ name: "Lukas", n: 4, by: "Mastercard" }, { name: "Priya", n: 2, by: "Google Pay" }, { name: "Sophie", n: 2, by: "Visa" }],
  [{ name: "Wei", n: 4, by: "Mastercard" }, { name: "Oliver", n: 3, by: "Visa" }, { name: "Emma", n: 3, by: "Apple Pay" }, { name: "Somchai", n: 2, by: "PromptPay" }],
];
const seats = (list: Guest[]) => list.reduce((sum, g) => sum + g.n, 0);

/** Where each photo sits in the wide-screen wall. On a phone they are one row to swipe. */
const TILE: Partial<Record<Scene, string>> = { island: "lg:col-span-2 lg:row-span-2", temple: "lg:row-span-2", raft: "lg:row-span-2" };
/** The wide Railay photo is already the first thing on the page, so islands show the other one here. */
const PIC = (a: Scene): Photo => (a === "island" ? "boat" : a);
const ORDER: Scene[] = ["island", "temple", "elephants", "dive", "raft", "market", "show", "trek", "cooking", "zip", "atv"];

/** A wall of activities. Choosing one loads it into the example below. */
export function ActivityPicker({ lang, activity, onActivity }: { lang: Lang; activity: Scene; onActivity: (a: Scene) => void }) {
  const c = COPY[lang];
  const pick = (a: Scene) => {
    onActivity(a);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("example")?.scrollIntoView({ behavior: still ? "auto" : "smooth" });
  };
  return (
    <div role="group" aria-label={c.try} className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:auto-rows-[232px] lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:p-0">
      {ORDER.filter((a) => SCENES.includes(a)).map((a) => (
        <button key={a} type="button" aria-pressed={a === activity} aria-label={c.acts[a].tab} onClick={() => pick(a)}
          className={`zoom group relative h-[340px] w-[252px] shrink-0 snap-start overflow-hidden rounded-md text-left lg:h-auto lg:w-auto ${TILE[a] ?? ""}`}>
          <Shot of={PIC(a)} lang={lang} decorative sizes={a === "island" ? "(min-width: 1024px) 600px, 340px" : "(min-width: 1024px) 420px, 340px"} className="h-full w-full" />
          <span className="shade-up absolute inset-0" aria-hidden="true" />
          <span className="absolute inset-x-0 bottom-0 p-5 text-white">
            <span className={`display block ${a === "island" ? "text-3xl lg:text-4xl" : "text-2xl"}`}>{c.acts[a].tab}</span>
            <span className="mt-1 block text-[15px]">{c.acts[a].tour}</span>
          </span>
          {a === activity && <span className="absolute inset-0 rounded-md border-4 border-saffron" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/**
 * A working example with both sides of a booking: pay on the customer's side and it lands in the
 * operator's guest list. Nothing is sent or paid.
 */
export function BookingDemo({ lang, rate, activity }: { lang: Lang; rate: number; activity: Scene }) {
  const c = COPY[lang];
  const act = c.acts[activity];
  const [day, setDay] = useState(0);
  const [guests, setGuests] = useState(2);
  const [mine, setMine] = useState<{ day: number; n: number } | null>(null);
  const taken = (d: number) => seats(BOOKED[d]) + (mine?.day === d ? mine.n : 0);
  const free = PLACES - taken(day);
  const count = Math.max(1, Math.min(guests, free));
  const dayName = c.days[day];
  const paidHere = mine?.day === day;
  const reset = () => { setMine(null); setDay(0); setGuests(2); };
  const list: (Guest & { me?: boolean })[] = [...BOOKED[day], ...(paidHere ? [{ name: c.you, n: mine.n, by: "Visa", me: true }] : [])];
  const step = "size-11 rounded-md border border-ink-300 text-xl hover:border-ink-950 disabled:opacity-40";

  return (
    <div className="grid overflow-hidden rounded-md bg-white shadow-[0_30px_60px_-40px_rgba(43,15,35,.5)] lg:grid-cols-[1.15fr_1fr]">
      <section aria-label={c.sees} className="flex flex-col">
        <Shot of={PIC(activity)} lang={lang} sizes="(min-width: 1024px) 700px, 100vw" className="appear aspect-[16/9] lg:aspect-[5/2]" />
        <div className="flex flex-1 flex-col p-5 sm:p-8">
          <p className="text-[15px] text-ink-500">{c.sees}</p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h3 className="display text-2xl sm:text-[1.7rem]">{act.tour}</h3>
            <p className="nums text-lg">{fill(c.each, { price: baht(act.price) })}</p>
          </div>
          <div role="group" aria-label={c.day} className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            {c.days.map((d, i) => {
              const left = PLACES - taken(i);
              return (
                <button key={d} type="button" aria-pressed={i === day} onClick={() => setDay(i)}
                  className={`min-h-[68px] rounded-md border px-1 py-2 text-center text-[15px] leading-snug transition-colors ${i === day ? "border-plum bg-plum text-white" : "border-ink-300 text-ink-950 hover:border-ink-950"}`}>
                  <span className="block font-semibold">{d}</span>
                  <span className={i === day ? "text-white" : "text-ink-500"}>{left <= 0 ? c.full : fill(c.left, { n: left })}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex flex-1 flex-col lg:min-h-[148px]" aria-live="polite">
            {paidHere ? (
              <>
                <p className="note note-paid">{fill(c.booked, { day: dayName, n: mine.n })}</p>
                <button type="button" onClick={reset} className="btn btn-secondary mt-3 w-full">{c.again}</button>
              </>
            ) : free <= 0 ? (
              <p className="note">{c.fullMsg}</p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span>{c.guests}</span>
                  <span className="flex items-center gap-1">
                    <button type="button" className={step} aria-label={c.less} disabled={count <= 1} onClick={() => setGuests(count - 1)}>−</button>
                    <output className="nums w-10 text-center text-lg font-semibold">{count}</output>
                    <button type="button" className={step} aria-label={c.more} disabled={count >= free} onClick={() => setGuests(count + 1)}>+</button>
                  </span>
                </div>
                <button type="button" className="btn btn-primary btn-lg nums mt-4 w-full text-lg" onClick={() => setMine({ day, n: count })}>{fill(c.pay, { amount: baht(count * act.price) })}</button>
              </>
            )}
            <p className="mt-auto pt-4 text-sm text-ink-500">{c.photoNote}</p>
          </div>
        </div>
      </section>

      <section aria-label={c.opSees} className="flex flex-col bg-plum p-5 text-white sm:p-8 lg:p-10">
        <p className="text-[15px] text-[#d9c3d1]">{c.opSees}</p>
        <h3 className="display mt-1 text-2xl text-white sm:text-[1.7rem]">{fill(c.list, { day: dayName })}</h3>
        <div className="mt-6 flex gap-1" aria-hidden="true">
          {Array.from({ length: PLACES }, (_, i) => <span key={i} className={`h-1.5 flex-1 transition-colors duration-500 ${i < taken(day) ? "bg-saffron" : "bg-white/20"}`} />)}
        </div>
        <p className="nums mt-3 text-[15px]">{fill(c.places, { n: taken(day) })}</p>
        <ul className="mt-6 divide-y divide-white/15 border-y border-white/15">
          {list.map((g) => (
            <li key={g.name} className={`nums grid min-h-13 grid-cols-[1fr_auto_5.5rem] items-center gap-x-3 text-[15px] ${g.me ? "arrive -mx-3 px-3" : ""}`}>
              <span className="font-medium">{g.name}<span className="font-normal text-[#d9c3d1]">{" × "}{g.n}</span></span>
              <span className="text-sm text-[#d9c3d1]">{g.by}</span>
              <span className="flex items-center justify-end gap-1.5"><IconCheck className="size-4 text-[#a9dcb0]" /><span className="sr-only">{c.isPaid}</span>{baht(g.n * act.price)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-8">
          <p className="flex items-baseline justify-between gap-4">
            <span>{fill(c.dayTotal, { day: dayName })}</span>
            <span className="nums text-3xl font-semibold tracking-[-0.02em]">{baht(taken(day) * act.price)}</span>
          </p>
          <p className="mt-3 min-h-[2.6rem] text-sm text-[#d9c3d1]">{paidHere && fill(c.fee, { rate, fee: baht(mine.n * act.price * rate / 100) })}</p>
        </div>
      </section>
    </div>
  );
}
