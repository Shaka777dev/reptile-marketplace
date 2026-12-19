import Image from "next/image";
import { sceneFor } from "@/config/scenes";
import { publicStorageUrl, type PublicBucket } from "@/lib/storage";
import { StillScene } from "./still-scene";

export function StorageImage({ bucket = "tour-images", path, alt, sizes = "(min-width: 1024px) 33vw, 100vw", priority = false, className = "", about }: {
  bucket?: PublicBucket; path: string | null | undefined; alt: string; sizes?: string; priority?: boolean; className?: string;
  /** What the tour is, so a missing photo gets a fitting drawing. */
  about?: string;
}) {
  const url = publicStorageUrl(bucket, path);
  return (
    <div className={`relative overflow-hidden bg-brand-soft ${className}`}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div role="img" aria-label={alt}><StillScene scene={sceneFor(about ?? alt)} /></div>
      )}
    </div>
  );
}
