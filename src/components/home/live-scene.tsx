"use client";
import { useEffect, useRef } from "react";
import { BOAT_IMAGE as boat, SEA_IMAGE as sea } from "@/config/scenes";
import type { SeaHandle } from "./live-sea";

/** Seats on the boat, as fractions of the photo: two rows of six. */
const SEATS = Array.from({ length: 12 }, (_, i) => { const c = Math.floor(i / 2), r = i % 2; return [0.385 + c * 0.0402, (r ? 0.7335 : 0.6875) + (r ? -1 : 1) * (c === 5 ? 0.003 : 0)] as const; });

export function LiveScene({ taken, held, arrivals, label }: { taken: number; held: number; arrivals: boolean; label: string }) {
  const spot = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), seats = useRef<HTMLDivElement>(null), live = useRef<SeaHandle | null>(null), was = useRef(taken), full = useRef(taken >= 12);

  useEffect(() => {
    const hero = spot.current?.closest<HTMLElement>(".hero"); if (!hero || !canvas.current || !seats.current) return;
    const el = canvas.current, map = seats.current, place = spot.current!; let gone = false;
    import("./live-sea").then((m) => m.startSea({ canvas: el, hero, spot: place, seats: map, sea, boat, still: matchMedia("(prefers-reduced-motion: reduce)").matches, onReady: () => { if (!gone) hero.classList.add("sea-on"); } }))
      .then((h) => { if (gone) h?.stop(); else { live.current = h; h?.setFull(full.current); } }).catch(() => { /* the still photo stays */ });
    return () => { gone = true; hero.classList.remove("sea-on"); live.current?.stop(); live.current = null; };
  }, []);

  // Newly paid guests land one by one: each makes a ripple and rocks the boat.
  useEffect(() => {
    const from = was.current; was.current = taken; const timers: ReturnType<typeof setTimeout>[] = [];
    if (arrivals && taken > from) for (let i = from; i < taken; i++) timers.push(setTimeout(() => { live.current?.dip(1); live.current?.ripple(0.47, i % 2 ? 0.79 : 0.645, 0.02, 0.5); }, (i - from) * 150 + 300));
    full.current = taken >= 12; timers.push(setTimeout(() => live.current?.setFull(taken >= 12), arrivals ? (taken - from) * 150 : 0));
    return () => timers.forEach(clearTimeout);
  }, [taken, arrivals]);

  const first = useRef(taken); if (!arrivals) first.current = taken;
  return (
    <div className="live" ref={spot}>
      <canvas ref={canvas} className="live-sea" aria-hidden="true" />
      <div className="live-seats" ref={seats} role="img" aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="live-boat" src={boat} alt="" />
        {SEATS.map(([x, y], i) => {
          const on = i < taken, fresh = on && arrivals && i >= first.current;
          return <span key={`${i}${on}`} className={on ? "seat on" : i < taken + held ? "seat held" : "seat"} style={{ left: `${x * 100}%`, top: `${y * 100}%`, animationDelay: fresh ? `${(i - first.current) * 150}ms` : undefined }} data-fresh={fresh || undefined}>
            {on && <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3.9" /><path d="M4.6 20.2c.5-4.3 3.5-6.6 7.4-6.6s6.9 2.3 7.4 6.6z" /></svg>}
          </span>;
        })}
      </div>
    </div>
  );
}
