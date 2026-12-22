import type { Lang } from "@/lib/i18n";

/** Thai has no spaces between words, so a heading only breaks where the text has a space. */
export function Phrases({ lang, children }: { lang: Lang; children: string }) {
  if (lang !== "th") return <>{children}</>;
  return <>{children.split(" ").map((p, i) => <span key={i}><span className="inline-block">{p}</span>{" "}</span>)}</>;
}
