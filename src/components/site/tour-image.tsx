import Image from "next/image";
import { publicStorageUrl, type PublicBucket } from "@/lib/storage";

/** An operator's own photo, or a plain panel in their colour while they have none. */
export function StorageImage({ bucket = "tour-images", path, alt, sizes = "(min-width: 1024px) 33vw, 100vw", priority = false, className = "", children }: {
  bucket?: PublicBucket; path: string | null | undefined; alt: string; sizes?: string; priority?: boolean; className?: string; children?: React.ReactNode;
}) {
  const url = publicStorageUrl(bucket, path);
  return (
    <div className={`relative overflow-hidden bg-brand-soft ${className}`}>
      {url
        ? <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
        : <p className="absolute inset-0 grid place-items-center text-[15px] text-ink-700">Photo coming soon</p>}
      {children}
    </div>
  );
}
