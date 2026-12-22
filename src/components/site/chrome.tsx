"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { COPY } from "@/components/home/copy";
import { CookieSettingsButton } from "@/components/site/analytics";
import { ALT, FOCUS, GROUND, photo, type Photo } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";

/** Remembers the language for a year. */
export function saveLang(l: Lang) {
  try {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch { /* cookies blocked */ }
}

/** One of the licensed photos, cropped to fill its box. */
export function Shot({ of, lang = "en", className = "", sizes, priority, decorative }: { of: Photo; lang?: Lang; className?: string; sizes: string; priority?: boolean; decorative?: boolean }) {
  return (
    <div className={`relative overflow-hidden bg-ink-100 ${className}`}>
      <Image key={of} src={photo(of)} alt={decorative ? "" : ALT[of][lang === "th" ? 1 : 0]} fill sizes={sizes} priority={priority} className="object-cover" style={{ objectPosition: FOCUS[of] }} />
    </div>
  );
}

/** The same photos framed by a Thai gabled roof. Set the width; the height follows. */
export function Gable({ of, lang = "en", roof, className = "", sizes, priority, decorative }: { of: Photo; lang?: Lang; roof?: string; className?: string; sizes: string; priority?: boolean; decorative?: boolean }) {
  return (
    <div className={`gable ${className}`} style={roof ? { ["--roof" as string]: roof } : undefined}>
      <Image key={of} src={photo(of)} alt={decorative ? "" : ALT[of][lang === "th" ? 1 : 0]} fill sizes={sizes} priority={priority} className="object-cover" style={{ objectPosition: FOCUS[of] }} />
    </div>
  );
}

function Wordmark({ name }: { name: string }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2 py-1 text-lg font-semibold tracking-[-0.02em] whitespace-nowrap text-ink-950">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/thai/marigold.svg" alt="" width={26} height={26} />
      {name}
    </Link>
  );
}

/** Site header. Pages rendered per visitor refresh on a language change; the cached homepage passes onLang. */
export function TopBar({ name, lang = "en", onLang, switcher = true, bare = false, cta = true }: { name: string; lang?: Lang; onLang?: (l: Lang) => void; switcher?: boolean; bare?: boolean; cta?: boolean }) {
  const router = useRouter();
  const c = COPY[lang];
  const choose = onLang ?? ((l: Lang) => { saveLang(l); router.refresh(); });
  if (bare) return <header className="bg-white"><div className="container-page flex min-h-16 items-center"><Wordmark name={name} /></div></header>;
  const link = "py-2 text-[15px] font-medium text-ink-700 hover:text-ink-950";
  return (
    <header className="relative z-10 bg-white">
      <div className="container-page flex flex-wrap items-center gap-x-7 pt-2 md:min-h-[72px] md:flex-nowrap md:pt-0">
        <Wordmark name={name} />
        {switcher && (
          <span className="ml-auto inline-flex text-[15px] md:order-3 md:ml-0" role="group" aria-label={lang === "th" ? "ภาษา" : "Language"}>
            {(["en", "th"] as const).map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => choose(l)}
                className={`min-h-11 px-2 ${lang === l ? "font-semibold text-ink-950 underline decoration-hibiscus decoration-2 underline-offset-[6px]" : "text-ink-500 hover:text-ink-950"}`}>
                {l === "en" ? "EN" : "ไทย"}
              </button>
            ))}
          </span>
        )}
        <nav aria-label={lang === "th" ? "เมนูหลัก" : "Main"} className="flex basis-full items-center gap-6 pb-1 md:order-2 md:ml-auto md:basis-auto md:gap-7 md:pb-0">
          <Link href="/pricing" className={link}>{c.pricing}</Link>
          <Link href="/#contact" className={link}>{c.contact}</Link>
          <Link href="/login" className={link}>{c.login}</Link>
        </nav>
        {cta && <Link href="/join" className="btn btn-primary btn-sm order-4 hidden lg:inline-flex">{c.apply}</Link>}
      </div>
    </header>
  );
}

export function Foot({ name, lang = "en", year }: { name: string; lang?: Lang; year: number }) {
  const c = COPY[lang];
  const link = "inline-block py-1.5 text-ink-950 underline-offset-4 hover:underline";
  return (
    <footer className="yam bg-marigold text-ink-950" lang={lang}>
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-8 py-12 text-[15px] sm:grid-cols-[1fr_auto_auto] sm:gap-x-16">
        <div className="col-span-2 flex flex-col items-start gap-1 sm:col-span-1">
          <Wordmark name={name} />
          <span className="pl-[34px] text-ink-700">{"© "}{year}</span>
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

const LEFT = "md:pl-[max(2rem,calc((100vw-1200px)/2+2rem))]";

/** Inside pages: the title on a colour block under a garland (beside a photo when the page has one), then the page's own content. */
export function PageShell({ name, lang = "en", title, lead, activity, switcher, children }: { name: string; lang?: Lang; title: string; lead?: string; activity?: Photo; switcher?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white" lang={lang}>
      <TopBar name={name} lang={lang} switcher={switcher} />
      <div className={`yam overflow-hidden text-ink-950 ${activity ? GROUND[activity] : "bg-marigold"}`}>
        <div className="garland" />
        <div className={`container-page ${activity ? "grid gap-x-12 md:grid-cols-[1.35fr_1fr]" : ""}`}>
          <div className={activity ? "pt-28 pb-10 md:self-center md:pt-44 md:pb-20" : "pt-28 pb-10 md:pt-44 md:pb-14"}>
            <h1 className="text-[2.6rem] md:text-6xl">{title}</h1>
            {lead && <p className="mt-5 max-w-[46ch] text-lg">{lead}</p>}
          </div>
          {activity && (
            <div className="flex items-end justify-center gap-4 md:pt-24">
              <Gable of={activity} lang={lang} priority sizes="(min-width: 768px) 700px, 500px" className="-mb-px w-[210px] md:w-[300px]" />
            </div>
          )}
        </div>
      </div>
      <main className="flex-1">{children}</main>
      <Foot name={name} lang={lang} year={YEAR()} />
    </div>
  );
}

/** Sign-in, password and message pages: the form on one side, a photo on a colour block on the other. */
export function CardShell({ name, lang = "en", activity = "dive", switcher, bare, children }: { name: string; lang?: Lang; activity?: Photo; switcher?: boolean; bare?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white" lang={lang}>
      <TopBar name={name} lang={lang} switcher={switcher} bare={bare} />
      <div className="flex flex-1 flex-col md:grid md:grid-cols-2">
        <main className={`flex items-center px-5 py-12 sm:px-8 ${LEFT}`}>
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
        <div className={`yam flex flex-1 items-end justify-center overflow-hidden pt-28 text-ink-950 md:pt-40 ${GROUND[activity]}`}>
          <div className="garland" />
          <Gable of={activity} lang={lang} priority sizes="(min-width: 768px) 820px, 500px" className="-mb-px w-[210px] md:w-[min(360px,34vw)]" />
        </div>
      </div>
    </div>
  );
}
