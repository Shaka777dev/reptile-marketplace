"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/animals", label: "Animals" },
  { href: "/admin/breeders", label: "Breeders" },
  { href: "/admin/commissions", label: "Commissions" },
  { href: "/admin/catalogue", label: "Catalogue" },
  { href: "/admin/enquiries", label: "Enquiries" },
];

export function AdminNav({ badges = {} }: { badges?: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin">
      {items.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        const badge = badges[i.href];
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${
              active ? "bg-forest-900/70 text-forest-300" : "text-bone-300 hover:bg-ink-800 hover:text-bone-50"
            }`}
          >
            {i.label}
            {badge ? <span className="rounded-full bg-amber-glow/20 px-2 text-xs text-amber-glow">{badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
