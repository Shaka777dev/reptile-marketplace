import { TH } from "./i18n-th";
import { LANG_COOKIE } from "./lang-cookie";

/**
 * Tiny translation helper for operator-facing pages. Strings are written in
 * English in the code; t() returns the Thai version when the operator chose
 * Thai and a translation exists, otherwise the English text. {name} slots are
 * filled from `vars`.
 */
export type Lang = "en" | "th";
export { LANG_COOKIE };

export function t(lang: Lang, text: string, vars?: Record<string, string | number>): string {
  let out = lang === "th" ? (TH[text] ?? text) : text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

/** Bind a language once: const tr = translator(lang); tr("Bookings") */
export function translator(lang: Lang) {
  return (text: string, vars?: Record<string, string | number>) => t(lang, text, vars);
}
