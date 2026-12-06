import Image from "next/image";
import { publicStorageUrl, type PublicBucket } from "@/lib/storage";

export function StorageImage({ bucket = "tour-images", path, alt, sizes = "(min-width: 1024px) 33vw, 100vw", priority = false, className = "" }: {
  bucket?: PublicBucket; path: string | null | undefined; alt: string; sizes?: string; priority?: boolean; className?: string;
}) {
  const url = publicStorageUrl(bucket, path);
  return (
    <div className={`relative overflow-hidden bg-brand-soft ${className}`}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center" role="img" aria-label={alt}>
          <svg viewBox="0 0 120 60" className="h-1/2 w-1/2 text-brand opacity-25" aria-hidden="true">
            <path d="M0 45c15-10 25-10 40 0s25 10 40 0 25-10 40 0v15H0z" fill="currentColor" />
            <path d="M0 52c15-8 25-8 40 0s25 8 40 0 25-8 40 0" stroke="currentColor" strokeWidth="2" fill="none" />
            <circle cx="92" cy="18" r="9" fill="currentColor" />
          </svg>
        </div>
      )}
    </div>
  );
}
