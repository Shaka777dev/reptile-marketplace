"use client";
import Link from "next/link";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";
import { baht, COPY, fill } from "./copy";
import "./home.css";

export type PlanPrice = { rate: number; monthlyFee: number };

/** Slide your monthly sales and see what each plan would cost. */
export function CostSlider({ lang, starter, pro, more }: { lang: Lang; starter: PlanPrice; pro: PlanPrice; more?: boolean }) {
    const c = COPY[lang];
    const [sales, setSales] = useState(50000);
    const costs = [sales * starter.rate / 100, sales * pro.rate / 100 + pro.monthlyFee];
    const plans = [
        { name: c.starter, cost: costs[0], text: fill(c.sDetail, { rate: starter.rate }), best: costs[0] <= costs[1] },
        { name: c.pro, cost: costs[1], text: fill(c.pDetail, { rate: pro.rate, fee: baht(pro.monthlyFee) }), best: costs[1] < costs[0] },
    ];
    return <section className="cost">
    <div className="wrap">
      <h2>{c.priceH}</h2>
      <div className="slide">
        <label htmlFor="hp-sales">{c.sales}</label>
        <output htmlFor="hp-sales">{baht(sales)}</output>
        <input id="hp-sales" type="range" min={10000} max={600000} step={5000} value={sales} aria-valuetext={baht(sales)} onChange={(e) => setSales(Number(e.target.value))} />
      </div>
      <div className="plans">
        {plans.map((p) => <div key={p.name} className={p.best ? "best" : undefined}>
          <h3>{p.name}{p.best && <em>{c.best}</em>}</h3>
          <strong>{baht(p.cost)}</strong>
          <p>{p.text}</p>
        </div>)}
      </div>
      <p className="zero">
        {c.zero}
        {more && <>{" "}<Link href="/pricing">{c.more2}</Link></>}
      </p>
    </div>
  </section>;
}
