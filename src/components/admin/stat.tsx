export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "amber" | "green" }) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-wider text-bone-500">{label}</p>
      <p className={`mt-2 font-display text-2xl sm:text-3xl ${tone === "amber" ? "text-amber-glow" : tone === "green" ? "text-forest-300" : "text-bone-50"}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-bone-500">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, children, description }: { title: string; children?: React.ReactNode; description?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-bone-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
