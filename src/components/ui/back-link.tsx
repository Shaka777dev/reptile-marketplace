import Link from "next/link";

/** Goes up one level. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 py-1 text-[15px] text-ink-700 hover:text-ink-950">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-4" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
      {children}
    </Link>
  );
}
