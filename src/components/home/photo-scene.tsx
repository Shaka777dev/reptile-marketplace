"use client";
import { useEffect, useRef } from "react";
import { sceneImage, sceneMap, type Kind } from "@/config/scenes";
import type { PhotoHandle } from "./live-photo";

/** Deep colour of each world, behind the words and under the booking card. Matches --world in the styles. */
export const TINT: Record<Kind, [number, number, number]> = { temple: [0.20, 0.07, 0.10], elephants: [0.05, 0.15, 0.08], market: [0.04, 0.14, 0.13], trek: [0.03, 0.16, 0.14], show: [0.05, 0.02, 0.08], cooking: [0.14, 0.05, 0.02], raft: [0.03, 0.15, 0.17], zip: [0.06, 0.15, 0.11], atv: [0.17, 0.08, 0.03], dive: [0.00, 0.10, 0.27] };

export function PhotoScene({ kind, taken = 12, held = 0, arrivals = false, label = "", bare = false }: { kind: Kind; taken?: number; held?: number; arrivals?: boolean; label?: string; bare?: boolean }) {
  const image = sceneImage(kind), map = sceneMap(kind);
  const spot = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), live = useRef<PhotoHandle | null>(null), was = useRef(taken), full = useRef(false);
  full.current = !bare && taken >= 12;
  useEffect(() => {
    const place = spot.current, el = canvas.current, hero = place?.closest<HTMLElement>(".hero"); if (!place || !el || !hero) return; let gone = false;
    import("./live-photo").then((m) => m.startPhoto({ canvas: el, hero, spot: place, kind, image, map, tint: TINT[kind], bare, still: matchMedia("(prefers-reduced-motion: reduce)").matches, onReady: () => { if (!gone) hero.classList.add("photo-on"); } }))
      .then((h) => { if (gone) h?.stop(); else { live.current = h; h?.setFull(full.current); } }).catch(() => { /* the still photo stays */ });
    return () => { gone = true; hero.classList.remove("photo-on"); live.current?.stop(); live.current = null; };
  }, [kind, image, map, bare]);
  useEffect(() => { const from = was.current; was.current = taken; if (arrivals && taken > from) live.current?.pulse(taken - from); live.current?.setFull(!bare && taken >= 12); }, [taken, arrivals, bare]);
  const first = useRef(taken); if (!arrivals) first.current = taken;
  return (
    <div className={bare ? "photo bare" : "photo"} ref={spot} style={{ ["--photo" as string]: `url("${image}")` }}>
      <canvas ref={canvas} className="live-sea" aria-hidden="true" />
      {!bare && <div className="places" role="img" aria-label={label}>{Array.from({ length: 12 }, (_, i) => {
        const on = i < taken, fresh = on && arrivals && i >= first.current;
        return <span key={`${i}${on}`} className={on ? "seat on" : i < taken + held ? "seat held" : "seat"} style={{ animationDelay: fresh ? `${(i - first.current) * 150}ms` : undefined }} data-fresh={fresh || undefined}>
          {on && <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3.9" /><path d="M4.6 20.2c.5-4.3 3.5-6.6 7.4-6.6s6.9 2.3 7.4 6.6z" /></svg>}</span>;
      })}</div>}
    </div>
  );
}
