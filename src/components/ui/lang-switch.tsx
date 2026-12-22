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
    <div className={`inline-flex text-[15px] ${className}`} role="group" aria-label="Language">
      {(["en", "th"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={lang === l}
          className={`min-h-9 px-2 first:pl-0 ${lang === l ? "font-semibold text-ink-950 underline decoration-hibiscus decoration-2 underline-offset-[6px]" : "text-ink-500 hover:text-ink-950"}`}>
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </div>
  );
}
