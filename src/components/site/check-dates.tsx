"use client";
import { useEffect, useState } from "react";

/** Phones only: a bar with the price that jumps to the calendar, and gets out of the way once it is on screen. */
export function CheckDates({ price, target }: { price: string; target: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(target);
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top > 0));
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  if (!show) return null;
  return (
    <div className="appear fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-ink-100 bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <p className="nums text-ink-700">from <span className="text-xl font-semibold text-ink-950">{price}</span></p>
      <a href={`#${target}`} className="btn btn-primary px-7">Check dates</a>
    </div>
  );
}
