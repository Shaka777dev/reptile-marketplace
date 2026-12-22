"use client";
import { useState } from "react";
import { Shot } from "@/components/site/chrome";
import { IconCheck } from "@/components/ui/icons";
import { GROUND, SCENES, type Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { baht, COPY, fill } from "./copy";

const PLACES = 12;
type Guest = { name: string; n: number; by: string };
/** Made-up guests already booked on each example day. */
const BOOKED: Guest[][] = [
  [{ name: "Anna", n: 2, by: "Visa" }, { name: "Kenji", n: 2, by: "Apple Pay" }, { name: "Marta", n: 1, by: "PromptPay" }],
  [{ name: "Lukas", n: 4, by: "Mastercard" }, { name: "Priya", n: 2, by: "Google Pay" }, { name: "Sophie", n: 2, by: "Visa" }],
  [{ name: "Wei", n: 4, by: "Alipay" }, { name: "Oliver", n: 3, by: "Visa" }, { name: "Emma", n: 3, by: "Apple Pay" }, { name: "Somchai", n: 2, by: "PromptPay" }],
];
const seats = (list: Guest[]) => list.reduce((sum, g) => sum + g.n, 0);

/** Pick an activity and the whole top of the page follows it. */
export function ActivityPicker({ lang, activity, onActivity }: { lang: Lang; activity: Scene; onActivity: (a: Scene) => void }) {
  const c = COPY[lang];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="display text-2xl md:text-3xl">{c.try}</h2>
        <a href="#contact" className="link text-[15px]">{c.other}</a>
      </div>
      <div role="group" aria-label={c.try} className="-mx-5 mt-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pt-1.5 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-11 lg:overflow-visible lg:px-0">
        {SCENES.map((a) => {
          const on = a === activity;
          return (
            <button key={a} type="button" aria-pressed={on} onClick={() => onActivity(a)} className="group w-[86px] shrink-0 snap-start rounded-xl text-center lg:w-auto">
              <Shot of={a} decorative sizes="160px" className={`aspect-square rounded-xl ${on ? "ring-[3px] ring-hibiscus ring-offset-2" : ""}`} />
              <span className={`mt-2 block text-[15px] ${on ? "font-semibold text-hibiscus" : "text-ink-700 group-hover:text-ink-950"}`}>{c.acts[a].tab}</span>
            </button>
          );
        })}
      </div>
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

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <section aria-label={c.sees} className="flex flex-col overflow-hidden rounded-2xl border border-ink-300 bg-white">
        <div className={`yam px-5 py-6 text-ink-950 transition-colors duration-300 sm:px-8 ${GROUND[activity]}`}>
          <p className="text-[15px]">{c.sees}</p>
          <h3 className="display mt-1 text-[1.7rem] leading-tight sm:text-[1.65rem]">{act.tour}</h3>
          <p className="nums mt-2 text-lg">{fill(c.each, { price: baht(act.price) })}</p>
        </div>
        <div className="flex flex-1 flex-col p-5 sm:p-8">
          <div role="group" aria-label={c.day} className="grid grid-cols-3 gap-2 sm:gap-3">
            {c.days.map((d, i) => {
              const left = PLACES - taken(i);
              return (
                <button key={d} type="button" aria-pressed={i === day} onClick={() => setDay(i)}
                  className={`min-h-[72px] rounded-lg border px-1 py-2 text-center text-[15px] leading-snug ${i === day ? "border-ink-950 bg-ink-950 text-white" : "border-ink-300 text-ink-950 hover:border-ink-950"}`}>
                  <span className="block font-semibold">{d}</span>
                  <span className={i === day ? "text-white" : "text-ink-500"}>{left <= 0 ? c.full : fill(c.left, { n: left })}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex flex-1 flex-col" aria-live="polite">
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
                    <button type="button" className="size-11 rounded-lg border border-ink-300 text-xl hover:border-ink-950 disabled:opacity-40" aria-label={c.less} disabled={count <= 1} onClick={() => setGuests(count - 1)}>−</button>
                    <output className="nums w-10 text-center text-lg font-semibold">{count}</output>
                    <button type="button" className="size-11 rounded-lg border border-ink-300 text-xl hover:border-ink-950 disabled:opacity-40" aria-label={c.more} disabled={count >= free} onClick={() => setGuests(count + 1)}>+</button>
                  </span>
                </div>
                <button type="button" className="btn btn-primary nums mt-4 w-full py-3.5 text-lg" onClick={() => setMine({ day, n: count })}>{fill(c.pay, { amount: baht(count * act.price) })}</button>
              </>
            )}
            <p className="mt-auto pt-4 text-sm text-ink-500">{c.photoNote}</p>
          </div>
        </div>
      </section>

      <section aria-label={c.opSees} className="flex flex-col overflow-hidden rounded-2xl border border-ink-300 bg-white">
        <div className="yam bg-ink-950 px-5 py-6 text-white [--yam:.09] sm:px-8">
          <p className="text-[15px]">{c.opSees}</p>
          <h3 className="display mt-1 text-[1.7rem] leading-tight text-marigold sm:text-[1.65rem]">{fill(c.list, { day: dayName })}</h3>
          <p className="nums mt-2 text-lg">{fill(c.places, { n: taken(day) })}</p>
        </div>
        <div className="flex flex-1 flex-col p-5 sm:p-8">
          {/* Twelve places: a marigold for each one taken. */}
          <div className="grid grid-cols-12 gap-1 sm:gap-1.5" aria-hidden="true">
            {Array.from({ length: PLACES }, (_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={`/images/thai/${i < taken(day) ? "marigold" : "place"}.svg`} alt="" className="aspect-square w-full" />
            ))}
          </div>
          <ul className="mt-5 divide-y divide-ink-100 border-y border-ink-100">
            {list.map((g) => (
              <li key={g.name} className={`nums grid min-h-11 grid-cols-[1fr_auto_5.25rem] items-center gap-x-3 text-[15px] ${g.me ? "arrive -mx-3 rounded-md px-3" : ""}`}>
                <span className="font-medium text-ink-950">{g.name}<span className="font-normal text-ink-500">{" × "}{g.n}</span></span>
                <span className="text-sm text-ink-500">{g.by}</span>
                <span className="flex items-center justify-end gap-1.5 text-ink-950"><IconCheck className="size-4 text-paid" /><span className="sr-only">{c.isPaid}</span>{baht(g.n * act.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto min-h-[5.6rem] pt-5">
            <p className="flex items-baseline justify-between gap-4">
              <span className="text-ink-700">{fill(c.dayTotal, { day: dayName })}</span>
              <span className="nums text-2xl font-semibold tracking-[-0.02em] text-ink-950">{baht(taken(day) * act.price)}</span>
            </p>
            {paidHere && <p className="mt-2 text-sm text-ink-700">{fill(c.fee, { rate, fee: baht(mine.n * act.price * rate / 100) })}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
