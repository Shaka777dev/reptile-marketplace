import type { CSSProperties } from "react";

/** Each operator picks one colour. This sets it on a wrapper, with whichever of white or plum reads best on top. */
export function brandStyle(color: string): CSSProperties {
  const m = /^#?([0-9a-f]{6})$/i.exec(color?.trim() ?? "");
  let ink = "#ffffff";
  if (m) {
    const lum = [0, 2, 4]
      .map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    if (1.05 / (lum + 0.05) < 4.5) ink = "#2b0f23";
  }
  return { "--brand": color, "--brand-ink": ink } as CSSProperties;
}
