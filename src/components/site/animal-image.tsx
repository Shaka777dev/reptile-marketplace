import Image from "next/image";
import { publicStorageUrl } from "@/lib/storage";

/** Listing photo with a tasteful scale-texture fallback when no photo exists yet. */
export function AnimalImage({
  path,
  alt,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
  className = "",
}: {
  path: string | null | undefined;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const url = publicStorageUrl("animal-images", path);
  if (!url) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden bg-ink-800 ${className}`} aria-label={`${alt} — photo coming soon`} role="img">
        <svg className="absolute inset-0 h-full w-full text-forest-500/10" aria-hidden="true">
          <defs>
            <pattern id="scales" width="28" height="16" patternUnits="userSpaceOnUse">
              <path d="M0 16a14 14 0 0 1 28 0M-14 8a14 14 0 0 1 28 0M14 8a14 14 0 0 1 28 0" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#scales)" />
        </svg>
        <span className="relative text-xs uppercase tracking-[0.2em] text-bone-500">Photo coming soon</span>
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden bg-ink-800 ${className}`}>
      <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}
