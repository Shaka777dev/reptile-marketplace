"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { REF_RE, TOKEN_RE, TRACKED_COOKIE } from "@/lib/booking-link";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Meta Pixel + Google tag for ad measurement, on public pages only.
 * Nothing loads until the visitor accepts (Thailand PDPA). IDs come from
 * NEXT_PUBLIC_META_PIXEL_ID and NEXT_PUBLIC_GA_ID; without them this renders nothing.
 */
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const CONSENT_KEY = "bs_consent";
const OPEN_EVENT = "bs-cookie-settings";
const PRIVATE = ["/manage", "/k/", "/login", "/auth", "/forgot-password"];

/**
 * A booking link carries a private code (?t=...). Take it out of the address bar before any ad script can read it;
 * the page keeps it in its own cookie. Returns false if it can't be hidden, and then nothing may be tracked.
 */
function hidePrivateCode(): boolean {
  if (!location.pathname.startsWith("/b/")) return true;
  const url = new URL(location.href);
  const code = url.searchParams.get("t");
  if (code === null) return true;
  // Only when the page has the code in its cookie (same test as middleware.ts), or the customer would lose the page.
  if (!navigator.cookieEnabled || !TOKEN_RE.test(code) || !REF_RE.test(url.pathname.split("/")[2] ?? "")) return false;
  url.searchParams.delete("t");
  window.history.replaceState(null, "", url.pathname + url.search);
  return !new URL(location.href).searchParams.has("t");
}
/** The address reported to Google: booking pages without anything after the "?". */
const pageAddress = () => (location.pathname.startsWith("/b/") ? location.origin + location.pathname : location.href);

type Win = Window & {
  fbq?: ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; disablePushState?: boolean; loaded?: boolean; version?: string; push?: unknown };
  _fbq?: unknown;
  dataLayer?: unknown[];
  gtag?: (...a: unknown[]) => void;
  bsTrack?: (event: string, params?: Record<string, unknown>) => void;
};

function readConsent(): string | null {
  try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}
function saveConsent(v: "yes" | "no") {
  try { localStorage.setItem(CONSENT_KEY, v); } catch { /* storage blocked: ask again next visit */ }
}

/** Removes the cookies Meta and Google set, so saying no later really stops them. */
function clearAdCookies() {
  document.cookie = `${TRACKED_COOKIE}=; path=/; max-age=0`;
  const parts = location.hostname.split(".");
  const domains = ["", ...parts.map((_, i) => `; domain=.${parts.slice(i).join(".")}`)];
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (!/^(_fbp|_fbc|_ga|_gid|_gat)/.test(name)) continue;
    for (const d of domains) document.cookie = `${name}=; path=/; max-age=0${d}`;
  }
}

function loadScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function startTracking() {
  const w = window as Win;
  if (w.bsTrack) return;
  if (PIXEL_ID) {
    if (!w.fbq) {
      const fbq = function (...args: unknown[]) {
        const f = fbq as Win["fbq"] & object;
        if (f.callMethod) f.callMethod(...args); else (f.queue as unknown[]).push(args);
      } as NonNullable<Win["fbq"]>;
      fbq.queue = []; fbq.loaded = true; fbq.version = "2.0"; fbq.push = fbq;
      fbq.disablePushState = true; // we report page views ourselves, on public pages only
      w.fbq = fbq; w._fbq = fbq;
      loadScript("https://connect.facebook.net/en_US/fbevents.js");
    }
    w.fbq!("set", "autoConfig", false, PIXEL_ID); // no automatic button or page-content collection
    w.fbq!("init", PIXEL_ID);
  }
  if (GA_ID) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function (...args: unknown[]) { w.dataLayer!.push(args); };
    w.gtag("js", new Date());
    w.gtag("set", "page_location", pageAddress());
    w.gtag("config", GA_ID, { send_page_view: false });
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
  }
  // Standard events: PageView, ViewContent, InitiateCheckout, Lead, Purchase
  w.bsTrack = (event, params = {}) => {
    if (w.fbq) w.fbq("track", event, params);
    if (w.gtag) {
      const ga: Record<string, string> = { PageView: "page_view", ViewContent: "view_item", InitiateCheckout: "begin_checkout", Purchase: "purchase", Lead: "generate_lead" };
      w.gtag("event", ga[event] ?? event, params);
    }
  };
  window.dispatchEvent(new Event("bs-tracking-ready"));
}

export function Analytics() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<string | null | undefined>(undefined);
  const [reopened, setReopened] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const configured = !!(PIXEL_ID || GA_ID);
  const enabled = configured && !PRIVATE.some((p) => pathname.startsWith(p));

  useEffect(() => { setConsent(readConsent()); }, []);
  useEffect(() => {
    if (!enabled || consent !== "yes") return;
    document.cookie = `${TRACKED_COOKIE}=1; path=/; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    if (!hidePrivateCode()) return;
    (window as Win).gtag?.("set", "page_location", pageAddress());
    startTracking();
    (window as Win).bsTrack?.("PageView", { page_path: pathname });
  }, [enabled, consent, pathname]);

  useEffect(() => {
    const open = () => { setConsent(readConsent()); setReopened(true); };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);
  useEffect(() => {
    if (!reopened) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setReopened(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reopened]);

  const choose = (v: "yes" | "no") => {
    saveConsent(v);
    setConsent(v);
    setReopened(false);
    if (v === "no") {
      clearAdCookies();
      // Scripts that already started can only be stopped by loading the page afresh.
      if ((window as Win).bsTrack) location.reload();
    }
  };

  if (!reopened && (!enabled || consent !== null)) return null;
  const current = consent === "yes" ? " You chose: Accept." : consent === "no" ? " You chose: No thanks." : "";
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-label="Cookie choice" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-lg border border-ink-300 bg-white p-4 text-[15px] shadow-[0_10px_40px_-8px_rgba(58,15,42,0.35)] sm:flex sm:items-center sm:gap-4">
      <p className="text-ink-700">{configured ? "We use cookies to measure our advertising." : "Advertising cookies are switched off on this site right now. We will follow your choice if that changes."} Your booking works either way.{reopened && current} <Link href="/legal/privacy" className="underline">Privacy</Link></p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => choose("no")}>No thanks</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => choose("yes")}>Accept</button>
      </div>
    </div>
  );
}

/** Reopens the cookie choice, so it is as easy to say no later as it was to accept. */
export function CookieSettingsButton({ className, children = "Cookie settings" }: { className?: string; children?: ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>{children}</button>;
}

/** Fires one tracking event when the page shows (only if the visitor accepted). `once` stops repeats, e.g. per booking. */
export function TrackEvent({ event, params, once }: { event: string; params?: Record<string, unknown>; once?: string }) {
  useEffect(() => {
    const fire = () => {
      const w = window as Win;
      if (!w.bsTrack || !hidePrivateCode()) return false;
      if (once) {
        try {
          const key = `bs_evt_${event}_${once}`;
          if (localStorage.getItem(key)) return true;
          localStorage.setItem(key, "1");
        } catch { /* ignore */ }
      }
      w.bsTrack(event, params);
      return true;
    };
    if (fire()) return;
    const onReady = () => { fire(); };
    window.addEventListener("bs-tracking-ready", onReady, { once: true });
    return () => window.removeEventListener("bs-tracking-ready", onReady);
  }, [event, once, params]);
  return null;
}
