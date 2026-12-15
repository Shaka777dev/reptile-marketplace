import "server-only";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, type Lang, translator } from "./i18n";

/** The visitor's chosen language (cookie), else Thai if their browser prefers Thai, else English. */
export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (c === "th" || c === "en") return c;
  const accept = (await headers()).get("accept-language") ?? "";
  return /^th\b/i.test(accept.trim()) ? "th" : "en";
}

export async function getTranslator() {
  const lang = await getLang();
  return { lang, tr: translator(lang) };
}
