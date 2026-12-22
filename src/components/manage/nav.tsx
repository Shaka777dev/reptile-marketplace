"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function ManageNav({ items }: { items: { href: string; label: string; badge?: number }[] }) {
  const path = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0" aria-label="Dashboard">
      {items.map((i) => {
        const active = i.href === "/manage" ? path === "/manage" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center justify-between gap-3 rounded-md px-3 py-2.5 text-[15px] ${active ? "bg-cobalt-soft font-semibold text-cobalt-deep" : "text-ink-700 hover:bg-ink-100 hover:text-ink-950"}`}>
            {i.label}
            {i.badge ? <span className="nums min-w-6 rounded bg-cobalt px-1.5 text-center text-sm font-semibold text-white">{i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
