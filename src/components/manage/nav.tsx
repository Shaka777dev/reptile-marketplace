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
            className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-[15px] transition ${active ? "bg-white font-semibold text-ink-950" : "text-white hover:bg-white/15"}`}>
            {i.label}
            {i.badge ? <span className="rounded-full bg-sunny px-2 text-xs font-semibold text-ink-950">{i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
