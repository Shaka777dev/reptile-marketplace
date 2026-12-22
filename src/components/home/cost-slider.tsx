"use client";
import Link from "next/link";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";
import { baht, COPY, fill } from "./copy";
import { Phrases } from "./phrases";

export type PlanPrice = { rate: number; monthlyFee: number };
const MIN = 10000, MAX = 600000;

/** Slide your monthly sales and see what each plan would cost. */
export function CostSlider({ lang, starter, pro, more }: { lang: Lang; starter: PlanPrice; pro: PlanPrice; more?: boolean }) {
  const c = COPY[lang];
  const [sales, setSales] = useState(50000);
  const costs = [sales * starter.rate / 100, sales * pro.rate / 100 + pro.monthlyFee];
  const plans = [
    { name: c.starter, cost: costs[0], text: fill(c.sDetail, { rate: starter.rate }), best: costs[0] <= costs[1] },
    { name: c.pro, cost: costs[1], text: fill(c.pDetail, { rate: pro.rate, fee: baht(pro.monthlyFee) }), best: costs[1] < costs[0] },
  ];
  return (
    <section className="bg-mist py-16 md:py-28" lang={lang}>
      <div className="container-page grid gap-x-20 gap-y-10 lg:grid-cols-2">
        <div>
          <h2 className="display text-[2rem] md:text-[2.9rem]"><Phrases lang={lang}>{c.priceH}</Phrases></h2>
          <div className="mt-8">
            <label htmlFor="hp-sales" className="text-ink-700">{c.sales}</label>
            <output htmlFor="hp-sales" className="nums mt-1 block text-4xl font-semibold tracking-[-0.02em] text-ink-950 md:text-5xl">{baht(sales)}</output>
            <input id="hp-sales" className="range mt-3" type="range" min={MIN} max={MAX} step={5000} value={sales} aria-valuetext={baht(sales)}
              style={{ ["--at" as string]: `${((sales - MIN) / (MAX - MIN)) * 100}%` }} onChange={(e) => setSales(Number(e.target.value))} />
          </div>
          <p className="mt-6 text-ink-700">
            {c.zero}
            {more && <>{" "}<Link href="/pricing" className="link">{c.more2}</Link></>}
          </p>
        </div>
        <dl className="self-end border-t border-ink-300">
          {plans.map((p) => (
            <div key={p.name} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 border-b border-ink-300 py-7">
              <dt className="text-xl font-semibold text-ink-950">{p.name}</dt>
              <dd className={`nums text-right text-3xl font-semibold tracking-[-0.02em] md:text-4xl ${p.best ? "text-ink-950" : "text-ink-500"}`}>{baht(p.cost)}</dd>
              <dd className="mt-1 text-ink-700">{p.text}</dd>
              <dd className="mt-1 text-right text-[15px] font-medium text-orchid">{p.best && c.best}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
