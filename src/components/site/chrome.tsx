"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { COPY } from "@/components/home/copy";
import { CookieSettingsButton } from "@/components/site/analytics";
import { ALT, FOCUS, photo, type Photo } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";

/** Remembers the language for a year. */
export function saveLang(l: Lang) {
  try {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch { /* cookies blocked */ }
}

/** One of the licensed photos, cropped to fill its box. */
export function Shot({ of, lang = "en", className = "", sizes, priority, decorative, children }: { of: Photo; lang?: Lang; className?: string; sizes: string; priority?: boolean; decorative?: boolean; children?: ReactNode }) {
  return (
    <div className={`relative overflow-hidden bg-ink-100 ${className}`}>
      <Image key={of} src={photo(of)} alt={decorative ? "" : ALT[of][lang === "th" ? 1 : 0]} fill sizes={sizes} quality={65} priority={priority} className="object-cover" style={{ objectPosition: FOCUS[of] }} />
      {children}
    </div>
  );
}

function Wordmark({ name }: { name: string }) {
  return <Link href="/" className="display py-2 text-[1.1rem] whitespace-nowrap min-[380px]:text-xl sm:text-[1.4rem]">{name}</Link>;
}

/**
 * Site header. `over` lays it on top of a photo or the plum band, in white. Pages rendered per visitor
 * refresh on a language change; the cached homepage passes onLang.
 */
export function TopBar({ name, lang = "en", onLang, switcher = true, bare = false, over = false }: { name: string; lang?: Lang; onLang?: (l: Lang) => void; switcher?: boolean; bare?: boolean; over?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const c = COPY[lang];
  const th = lang === "th";
  const [open, setOpen] = useState(false);
  const choose = onLang ?? ((l: Lang) => { saveLang(l); router.refresh(); });
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const light = over && !open;
  const tone = light ? "text-white" : "text-ink-950";
  const links = [["/pricing", c.pricing], ["/#contact", c.contact], ["/login", c.login]] as const;
  const langs = switcher && (
    <span className="inline-flex text-[15px]" role="group" aria-label={th ? "ภาษา" : "Language"}>
      {(["en", "th"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => choose(l)}
          className={`min-h-11 px-2 ${lang === l ? "font-semibold underline decoration-saffron decoration-2 underline-offset-[7px]" : "opacity-85 hover:opacity-100"}`}>
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </span>
  );

  return (
    <header className={`z-30 ${tone} ${over ? "absolute inset-x-0 top-0" : "relative border-b border-ink-100 bg-white"} ${open ? "bg-white" : ""}`}>
      {light && <div className="shade-down pointer-events-none absolute inset-x-0 top-0 -z-10 h-36" aria-hidden="true" />}
      <div className="container-page flex min-h-[68px] items-center gap-4 md:gap-8 md:min-h-[84px]">
        <Wordmark name={name} />
        {!bare && (
          <>
            <nav aria-label={th ? "เมนูหลัก" : "Main"} className="ml-auto hidden items-center gap-8 md:flex">
              {links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="py-2 text-[15px] font-medium underline-offset-[7px] hover:underline aria-[current=page]:underline">{label}</Link>)}
              {langs}
            </nav>
            {path !== "/join" && <Link href="/join" className="btn btn-primary hidden lg:inline-flex">{c.apply}</Link>}
            <button type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)} className="-mr-2 ml-auto flex min-h-11 shrink-0 items-center gap-2 px-2 text-[15px] font-medium md:hidden">
              {open ? (th ? "ปิด" : "Close") : (th ? "เมนู" : "Menu")}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-6" aria-hidden="true">{open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M3 8h18M3 16h18" />}</svg>
            </button>
          </>
        )}
      </div>
      {!bare && open && (
        <div id="site-menu" className="appear border-t border-ink-100 bg-white pb-8 text-ink-950 shadow-[0_24px_40px_-20px_rgba(43,15,35,.45)] md:hidden">
          <nav aria-label={th ? "เมนูหลัก" : "Main"} className="container-page">
            <ul>
              {[["/", c.home] as const, ...links].map(([href, label]) => (
                <li key={href} className="border-b border-ink-100"><Link href={href} onClick={() => setOpen(false)} className="display block py-4 text-2xl">{label}</Link></li>
              ))}
            </ul>
            <div className="mt-6 flex items-center justify-between gap-4">
              <Link href="/join" onClick={() => setOpen(false)} className="btn btn-primary btn-lg grow">{c.apply}</Link>
              {langs}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export function Foot({ name, lang = "en", year }: { name: string; lang?: Lang; year: number }) {
  const c = COPY[lang];
  const link = "inline-block py-1.5 text-[#e6d9e1] underline-offset-[5px] hover:text-white hover:underline";
  return (
    <footer className="bg-plum text-white" lang={lang}>
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-14 text-[15px] sm:grid-cols-[1fr_auto_auto] sm:gap-x-20 md:py-20">
        <div className="col-span-2 flex flex-col items-start sm:col-span-1">
          <Wordmark name={name} />
          <span className="mt-1 text-[#d9c3d1]">{"© "}{year}</span>
        </div>
        <nav aria-label="Footer" className="contents">
          <ul>
            <li><Link className={link} href="/">{c.home}</Link></li>
            <li><Link className={link} href="/pricing">{c.pricing}</Link></li>
            <li><Link className={link} href="/#contact">{c.contact}</Link></li>
            <li><Link className={link} href="/join">{c.apply}</Link></li>
          </ul>
          <ul>
            <li><Link className={link} href="/legal/booking-terms">{c.terms}</Link></li>
            <li><Link className={link} href="/legal/operator-terms">{c.opTerms}</Link></li>
            <li><Link className={link} href="/legal/privacy">{c.privacy}</Link></li>
            <li><CookieSettingsButton className={link}>{c.cookies}</CookieSettingsButton></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}

const YEAR = () => new Date().getFullYear();

/** Inside pages: the title on a full-width photo, or on the plum band when the page has none. */
export function PageShell({ name, lang = "en", title, lead, activity, switcher, children }: { name: string; lang?: Lang; title: string; lead?: string; activity?: Photo; switcher?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white" lang={lang}>
      <TopBar name={name} lang={lang} switcher={switcher} over />
      <div className={`relative isolate flex flex-col justify-end bg-plum text-white ${activity ? "min-h-[440px] md:min-h-[560px]" : "min-h-[290px] md:min-h-[380px]"}`}>
        {activity && <Shot of={activity} lang={lang} priority sizes="100vw" className="!absolute inset-0 -z-10"><div className="shade-up absolute inset-0" /></Shot>}
        <div className="container-page pt-28 pb-10 md:pb-16">
          <h1 className="max-w-[20ch] text-[2.5rem] text-white sm:text-5xl md:text-6xl">{title}</h1>
          {lead && <p className="mt-5 max-w-[56ch] text-lg">{lead}</p>}
        </div>
      </div>
      <main className="flex-1">{children}</main>
      <Foot name={name} lang={lang} year={YEAR()} />
    </div>
  );
}

/** Sign-in, password and message pages: the form on one side, a photo on the other. */
export function CardShell({ name, lang = "en", activity = "dive", switcher, bare, children }: { name: string; lang?: Lang; activity?: Photo; switcher?: boolean; bare?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white" lang={lang}>
      <TopBar name={name} lang={lang} switcher={switcher} bare={bare} />
      <div className="flex flex-1 flex-col md:grid md:grid-cols-2">
        <main className="flex items-center px-5 py-14 sm:px-8 md:pl-[max(2rem,calc((100vw-1280px)/2+3rem))]">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
        <Shot of={activity} lang={lang} priority sizes="(min-width: 768px) 50vw, 100vw" className="min-h-64 flex-1" />
      </div>
    </div>
  );
}
