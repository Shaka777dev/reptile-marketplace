"use client";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";

/** EN / ไทย toggle. Remembers the choice for a year. */
export function LangSwitch({ lang, className = "" }: { lang: Lang; className?: string }) {
  const router = useRouter();
  const set = (l: Lang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    router.refresh();
  };
  return (
    <div className={`inline-flex rounded-lg bg-white p-0.5 text-sm ${className}`} role="group" aria-label="Language">
      {(["en", "th"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={lang === l}
          className={`rounded-md px-3 py-1.5 ${lang === l ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-ink-100"}`}>
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </div>
  );
}
