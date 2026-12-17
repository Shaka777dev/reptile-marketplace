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
    <div className="card overflow-hidden border-2 border-ink-950 shadow-[5px_5px_0_var(--brand)]">
      <div className="pakama h-2 border-b-2 border-ink-950" />
      <div className="p-5 sm:p-6">
      <p className="mb-4 flex items-baseline gap-2"><span className="font-display text-3xl text-ink-950">{fmtTHB(props.price)}</span> <span className="text-sm text-ink-500">per adult</span></p>

      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn btn-ghost btn-sm" disabled={!canGoBack || loading} onClick={() => loadMonth(addMonths(month, -1))} aria-label="Previous month">‹</button>
        <span className="font-display text-base">{monthLabel}</span>
        <button type="button" className="btn btn-ghost btn-sm" disabled={loading} onClick={() => loadMonth(addMonths(month, 1))} aria-label="Next month">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase text-ink-500">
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
              className={`relative aspect-square rounded-full text-sm transition ${isSel ? "bg-brand font-semibold text-white ring-2 ring-ink-950 ring-offset-2 ring-offset-paper" : ok ? "bg-brand-soft font-medium text-ink-950 hover:ring-2 hover:ring-brand" : "text-ink-300 line-through decoration-ink-300/60"}`}>
              {Number(iso.slice(8))}
              {low && !isSel && <span className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-turmeric-500" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-500"><span className="mr-1 inline-block size-2 rounded-full bg-turmeric-500" /> Only a few spots left</p>

      <div className="mt-5 space-y-3 border-t border-ink-100 pt-5">
        <Counter label="Adults" value={adults} min={1} onChange={setAdults} />
        <Counter label={props.childPrice != null ? `Children${props.childAgeNote ? ` (${props.childAgeNote})` : ""}` : "Children"}
          sub={props.childPrice != null ? fmtTHB(props.childPrice) + " each" : "same price as adults"} value={children} min={0} onChange={setChildren} />
        {selected && <p className="text-xs text-ink-500">{days[selected]?.spots_left} spots left on this date</p>}
        {tooMany && <p className="text-xs text-red-600">Too many guests — maximum {Math.min(props.maxGuests, spots)} for this booking.</p>}
        {tooFew && <p className="text-xs text-red-600">This tour needs at least {props.minGuests} guests.</p>}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-ink-100 pt-5">
        <span className="text-sm text-ink-500">Total</span>
        <span className="font-display text-2xl">{fmtTHB(total)}</span>
      </div>
      <button type="button" className="btn btn-primary mt-4 w-full py-3 text-base" disabled={!selected || tooMany || tooFew}
        onClick={() => router.push(`${props.bookUrl}?date=${selected}&adults=${adults}&children=${children}`)}>
        {selected ? "Continue" : "Choose a date"}
      </button>
      <p className="mt-3 text-center text-xs text-ink-500">{props.payNote ?? "Secure payment on the next step"}</p>
      </div>
    </div>
  );
}

function Counter({ label, sub, value, min, onChange }: { label: string; sub?: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {sub && <p className="text-xs text-ink-500">{sub}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="flex size-9 items-center justify-center rounded-full border-2 border-ink-950 bg-paper text-lg disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label}`}>−</button>
        <span className="w-5 text-center font-semibold" aria-live="polite">{value}</span>
        <button type="button" className="flex size-9 items-center justify-center rounded-full border-2 border-ink-950 bg-paper text-lg" onClick={() => onChange(value + 1)} aria-label={`More ${label}`}>+</button>
      </div>
    </div>
  );
}
