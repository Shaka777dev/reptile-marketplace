import type { Scene } from "@/config/scenes";

/** A drawing that stands in for a missing photo. Clearly an illustration, so nobody mistakes it for the operator's own picture. */
export function StillScene({ scene }: { scene: Scene }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/images/placeholders/${scene}.svg`} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
}
