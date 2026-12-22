import Image from "next/image";
import { publicStorageUrl, type PublicBucket } from "@/lib/storage";

/** An operator's own photo, or a plain panel in their colour while they have none. */
export function StorageImage({ bucket = "tour-images", path, alt, sizes = "(min-width: 1024px) 33vw, 100vw", priority = false, className = "" }: {
  bucket?: PublicBucket; path: string | null | undefined; alt: string; sizes?: string; priority?: boolean; className?: string;
}) {
  const url = publicStorageUrl(bucket, path);
  return (
    <div className={`relative overflow-hidden bg-brand-soft ${className}`}>
      {url
        ? <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
        : <div className="yam absolute inset-0 grid place-items-center text-brand [--yam:.16]"><p className="rounded-md bg-white px-3 py-1.5 text-[15px] text-ink-950">Photo coming soon</p></div>}
    </div>
  );
}
