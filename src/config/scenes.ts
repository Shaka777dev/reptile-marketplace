/** The eleven worlds shown on the homepage, in the order of the activity buttons. */
export const KINDS = ["temple", "elephants", "market", "trek", "show", "cooking", "raft", "zip", "atv", "dive"] as const;
export type Kind = (typeof KINDS)[number];
export type Scene = "island" | Kind;
export const SCENES: readonly Scene[] = ["island", ...KINDS];

/** Picture and motion map for a living photo. To change a picture, replace the file; if its layout changes, redraw its map too. */
export const sceneImage = (kind: Kind) => `/images/scenes/${kind}.webp`;
export const sceneMap = (kind: Kind) => `/images/scenes/${kind}-map.webp`;
export const SEA_IMAGE = "/images/scenes/sea.webp";
export const BOAT_IMAGE = "/images/scenes/boat.webp";

/** Picks the drawing that suits a tour without photos, from its category and title. */
export function sceneFor(text: string): Scene {
  const t = text.toLowerCase();
  const rules: [RegExp, Scene][] = [
    [/scuba|\bdiv(e|ing|er)/, "dive"], [/eleph|wildlife|reptile|bird/, "elephants"], [/raft|kayak|paddle|canoe/, "raft"], [/zip/, "zip"], [/\batv|quad|buggy/, "atv"],
    [/cook|food class/, "cooking"], [/market|street food|food/, "market"], [/temple|culture|city|ayutthaya/, "temple"], [/muay|boxing|show|cabaret/, "show"], [/trek|hik|jungle|nature|waterfall|adventure/, "trek"],
  ];
  return rules.find(([r]) => r.test(t))?.[1] ?? "island";
}
