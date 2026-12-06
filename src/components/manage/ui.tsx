export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "amber" | "green" }) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-wider text-ink-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold sm:text-3xl ${tone === "amber" ? "text-amber-600" : tone === "green" ? "text-emerald-700" : "text-ink-950"}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "green", children }: { tone?: "green" | "amber" | "red"; children: React.ReactNode }) {
  const c = tone === "green" ? "bg-emerald-50 text-emerald-800" : tone === "amber" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700";
  return <p className={`mb-4 rounded-xl p-3 text-sm ${c}`}>{children}</p>;
}
