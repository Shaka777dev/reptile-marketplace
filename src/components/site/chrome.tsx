"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { COPY } from "@/components/home/copy";
import { LiveScene } from "@/components/home/live-scene";
import { PhotoScene } from "@/components/home/photo-scene";
import { CookieSettingsButton } from "@/components/site/analytics";
import "@/components/home/home.css";
import type { Kind, Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";

/** Remembers the language for a year. */
export function saveLang(l: Lang) { 
    try {
        document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    }
    catch { /* cookies blocked */ }
}
export function Ripples() {
    return <svg className="ripples" aria-hidden="true">
    <defs>
      <pattern id="rip" width="260" height="150" patternUnits="userSpaceOnUse">
        <path d="M10 30q30-16 60 0t60 0M150 84q26-14 52 0t46 0M30 124q20-10 40 0t34 0" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#rip)" />
  </svg>;
}
export function Shore() {
    return <svg className="shore" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 34C200 4 380 64 620 40s420-44 820 4V90H0Z" fill="#fff" opacity=".45" />
    <path d="M0 56C240 26 420 82 700 60s460-30 740-2V90H0Z" fill="#fff" />
  </svg>;
}
/** Site header. Pages rendered per visitor refresh on a language change; the cached homepage passes onLang. */
export function TopBar({ name, lang = "en", onLang, switcher = true, bare = false }: { name: string; lang?: Lang; onLang?: (l: Lang) => void; switcher?: boolean; bare?: boolean }) {
    const router = useRouter();
    const c = COPY[lang];
    const choose = onLang ?? ((l: Lang) => { saveLang(l); router.refresh(); });
    return <header className="wrap top">
    <Link className="logo" href="/">{name}</Link>
    {!bare && <nav>
      <Link href="/pricing">{c.pricing}</Link>
      <Link href="/login">{c.login}</Link>
      {switcher && <span className="langs" role="group" aria-label="Language">
        {(["en", "th"] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => choose(l)}>{l === "en" ? "EN" : "ไทย"}</button>)}
      </span>}
    </nav>}
  </header>;
}
export function Foot({ name, lang = "en", year }: { name: string; lang?: Lang; year: number }) {
    const c = COPY[lang];
    return <footer>
    <div className="wrap">
      <Link className="logo" href="/">{name}</Link>
      <nav aria-label="Footer">
        <Link href="/">{c.home}</Link>
        <Link href="/pricing">{c.pricing}</Link>
        <Link href="/#contact">{c.contact}</Link>
        <Link href="/legal/booking-terms">{c.terms}</Link>
        <Link href="/legal/privacy">{c.privacy}</Link>
        <Link href="/legal/operator-terms">{c.opTerms}</Link>
        <CookieSettingsButton>{c.cookies}</CookieSettingsButton>
      </nav>
      <span>{"© "}{year}</span>
    </div>
  </footer>;
}
const YEAR = () => new Date().getFullYear();
/** Inside pages: the same living scene as the homepage in a shorter header, then the page's own content on white. */
export function PageShell({ name, lang, title, lead, activity = "island", switcher, children }: { name: string; lang?: Lang; title: string; lead?: string; activity?: Scene; switcher?: boolean; children: ReactNode }) {
    return <div className="min-h-dvh bg-white" lang={lang}>
    <div className="hp" lang={lang}>
      <div className={`hero slim on-${activity}${activity === "island" ? "" : " lit"}`}>
        <Ripples />
        <TopBar name={name} lang={lang} switcher={switcher} />
        <div className="wrap say"><h1>{title}</h1>{lead && <p className="sub">{lead}</p>}</div>
        <div className="wrap"><div className="sea" aria-hidden="true">
          {activity === "island"
            ? <LiveScene taken={9} held={0} arrivals={false} label="" />
            : <PhotoScene kind={activity} taken={9} />}
        </div></div>
        <Shore />
      </div>
    </div>
    <main>{children}</main>
    <div className="hp"><Foot name={name} lang={lang} year={YEAR()} /></div>
  </div>;
}
/** Sign-in, password and message pages: one card over a moving scene. */
export function CardShell({ name, lang, activity = "dive", switcher, bare, wide, children }: { name: string; lang?: Lang; activity?: Kind; switcher?: boolean; bare?: boolean; wide?: boolean; children: ReactNode }) {
    return <div className="over" lang={lang}>
    <div className="hp" lang={lang}>
      <div className={`hero full lit on-${activity}`}>
        <Ripples />
        <TopBar name={name} lang={lang} switcher={switcher} bare={bare} />
        <div className="sea" aria-hidden="true"><PhotoScene kind={activity} bare /></div>
      </div>
    </div>
    <main className={wide ? "wide" : undefined}><div className="card">{children}</div></main>
  </div>;
}
