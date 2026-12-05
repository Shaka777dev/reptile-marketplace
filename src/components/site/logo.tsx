import Link from "next/link";
import { siteConfig } from "@/config/site";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label={`${siteConfig.name} home`}>
      {/* Abstract scale mark — deliberately not a cartoon */}
      <svg viewBox="0 0 32 32" className="size-8 text-forest-400 transition group-hover:text-forest-300" aria-hidden="true">
        <path fill="currentColor" d="M16 2c6 4 10 9 10 15a10 10 0 0 1-20 0C6 11 10 6 16 2z" opacity=".25" />
        <path fill="none" stroke="currentColor" strokeWidth="1.6" d="M16 6c4 3 6.5 6.5 6.5 11M16 6c-4 3-6.5 6.5-6.5 11M9.5 17c2 1.6 4.2 2.4 6.5 2.4s4.5-.8 6.5-2.4M11 23c1.6 1 3.2 1.5 5 1.5s3.4-.5 5-1.5" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight text-bone-50">{siteConfig.name}</span>
    </Link>
  );
}
