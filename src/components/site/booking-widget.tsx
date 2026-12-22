"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Day = { day: string; spots_left: number; bookable: boolean };

function monthStart(iso: string) { return iso.slice(0, 8) + "01"; }
function addMonths(iso: string, n: number) {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
function monthEnd(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
const fmtTHB = (n: number) => "฿" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function BookingWidget(props: {
  tourId: string; bookUrl: string; today: string; initial: Day[];
  price: number; childPrice: number | null; childAgeNote: string | null;
  minGuests: number; maxGuests: number; payNote?: string;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(monthStart(props.initial.find((d) => d.bookable)?.day ?? props.today));
  const [days, setDays] = useState<Record<string, Day>>(() => Object.fromEntries(props.initial.map((d) => [d.day, d])));
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [adults, setAdults] = useState(Math.max(1, Math.min(2, props.maxGuests)));
  const [children, setChildren] = useState(0);

  async function loadMonth(m: string) {
    setMonth(m);
    if (days[m] !== undefined && days[monthEnd(m)] !== undefined) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/availability?tour=${props.tourId}&from=${m}&to=${monthEnd(m)}`);
      const json = (await res.json()) as { days?: Day[] };
      setDays((prev) => ({ ...prev, ...Object.fromEntries((json.days ?? []).map((d) => [d.day, d])) }));
    } finally {
      setLoading(false);
    }
  }

  const grid = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0=Sun
    const lead = (first + 6) % 7; // Monday-first
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= count; d++) cells.push(`${month.slice(0, 8)}${String(d).padStart(2, "0")}`);
    return cells;
  }, [month]);

  const guests = adults + children;
  const spots = selected ? days[selected]?.spots_left ?? 0 : Infinity;
  const total = adults * props.price + children * (props.childPrice ?? props.price);
  const tooMany = guests > Math.min(props.maxGuests, spots);
  const tooFew = guests < props.minGuests;
  const monthLabel = new Date(month + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const canGoBack = month > monthStart(props.today);

  return (
    <div className="rounded-md border border-ink-300 bg-white p-5 shadow-[0_24px_48px_-36px_rgba(43,15,35,.55)] sm:p-7">
      <p className="mb-4"><span className="nums text-3xl font-semibold tracking-[-0.02em] text-ink-950">{fmtTHB(props.price)}</span> <span className="ml-1 text-ink-700">per adult</span></p>

      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn btn-ghost size-11 px-0" disabled={!canGoBack || loading} onClick={() => loadMonth(addMonths(month, -1))} aria-label="Previous month"><Chevron left /></button>
        <span className="font-semibold text-ink-950">{monthLabel}</span>
        <button type="button" className="btn btn-ghost size-11 px-0" disabled={loading} onClick={() => loadMonth(addMonths(month, 1))} aria-label="Next month"><Chevron /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm text-ink-500">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>
      <div className={`grid grid-cols-7 gap-1 ${loading ? "opacity-50" : ""}`}>
        {grid.map((iso, i) => {
          if (!iso) return <span key={`x${i}`} />;
          const info = days[iso];
          const ok = !!info?.bookable;
          const isSel = selected === iso;
          const low = ok && info.spots_left <= 3;
          return (
            <button key={iso} type="button" disabled={!ok} onClick={() => setSelected(iso)}
              aria-pressed={isSel} aria-label={`${iso}${ok ? `, ${info.spots_left} spots left` : ", unavailable"}`}
              className={`nums relative aspect-square rounded-md text-[15px] ${isSel ? "bg-brand font-semibold text-[color:var(--brand-ink)]" : ok ? "bg-brand-soft font-medium text-ink-950 hover:ring-2 hover:ring-brand hover:ring-inset" : "text-ink-300"}`}>
              {Number(iso.slice(8))}
              {low && !isSel && <span className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-amber-600" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-ink-500"><span className="mr-1.5 inline-block size-1.5 rounded-full bg-amber-600 align-middle" /> Only a few spots left</p>

      <div className="mt-5 space-y-3 border-t border-ink-100 pt-5">
        <Counter label="Adults" value={adults} min={1} onChange={setAdults} />
        <Counter label={props.childPrice != null ? `Children${props.childAgeNote ? ` (${props.childAgeNote})` : ""}` : "Children"}
          sub={props.childPrice != null ? fmtTHB(props.childPrice) + " each" : "same price as adults"} value={children} min={0} onChange={setChildren} />
        {selected && <p className="text-[15px] text-ink-700">{days[selected]?.spots_left} spots left on this date</p>}
        {tooMany && <p className="text-[15px] text-danger">Too many guests. The maximum is {Math.min(props.maxGuests, spots)} for this booking.</p>}
        {tooFew && <p className="text-[15px] text-danger">This tour needs at least {props.minGuests} guests.</p>}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-ink-100 pt-5">
        <span className="text-ink-700">Total</span>
        <span className="nums text-2xl font-semibold tracking-[-0.02em] text-ink-950">{fmtTHB(total)}</span>
      </div>
      <button type="button" className="btn btn-primary btn-lg mt-4 w-full" disabled={!selected || tooMany || tooFew}
        onClick={() => router.push(`${props.bookUrl}?date=${selected}&adults=${adults}&children=${children}`)}>
        {selected ? "Continue" : "Choose a date"}
      </button>
      <p className="mt-3 text-sm text-ink-500">{props.payNote ?? "Secure payment on the next step"}</p>
    </div>
  );
}

function Chevron({ left }: { left?: boolean }) {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-4" aria-hidden="true"><path d={left ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5"} /></svg>;
}

function Counter({ label, sub, value, min, onChange }: { label: string; sub?: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="font-medium text-ink-950">{label}</p>
        {sub && <p className="text-sm text-ink-500">{sub}</p>}
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className="flex size-11 items-center justify-center rounded-md border border-ink-300 text-xl hover:border-ink-500 disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label}`}>−</button>
        <span className="nums w-9 text-center text-lg font-semibold" aria-live="polite">{value}</span>
        <button type="button" className="flex size-11 items-center justify-center rounded-md border border-ink-300 text-xl hover:border-ink-500" onClick={() => onChange(value + 1)} aria-label={`More ${label}`}>+</button>
      </div>
    </div>
  );
}
