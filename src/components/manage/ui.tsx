/** A row of figures in one frame. Put <Stat> items inside. */
export function Stats({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 }) {
  return (
    <div className="overflow-hidden rounded-md border border-ink-100">
      <dl className={`-mr-px -mb-px grid grid-cols-2 ${cols === 3 ? "sm:grid-cols-3" : "xl:grid-cols-4"}`}>{children}</dl>
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "amber" | "green" }) {
  return (
    <div className="border-r border-b border-ink-100 p-4 sm:p-5">
      <dt className="text-[15px] text-ink-700">{label}</dt>
      <dd className={`nums mt-1 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl ${tone === "amber" ? "text-amber-800" : tone === "green" ? "text-paid" : "text-ink-950"}`}>{value}</dd>
      {hint && <dd className="mt-1 text-sm text-ink-500">{hint}</dd>}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-ink-700">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "green", children }: { tone?: "green" | "amber" | "red"; children: React.ReactNode }) {
  return <p className={`note mb-5 ${tone === "green" ? "note-paid" : tone === "amber" ? "note-wait" : "note-bad"}`}>{children}</p>;
}
