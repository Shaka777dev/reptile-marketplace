"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function ManageNav({ items }: { items: { href: string; label: string; badge?: number }[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Dashboard">
      {items.map((i) => {
        const active = i.href === "/manage" ? path === "/manage" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href}
            className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${active ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-ink-100"}`}>
            {i.label}
            {i.badge ? <span className={`rounded-full px-2 text-xs ${active ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
