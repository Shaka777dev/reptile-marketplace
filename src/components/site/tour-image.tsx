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
        // No photo yet: the operator's colour woven as pha khao ma, with a small sun-and-sea mark
        <div className="pakama absolute inset-0 flex items-center justify-center" role="img" aria-label={alt}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
          <svg viewBox="0 0 120 60" className="relative h-1/3 w-1/3 text-[#fffcf5] opacity-80" aria-hidden="true">
            <circle cx="88" cy="18" r="10" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M4 44c14-9 24-9 38 0s24 9 38 0 24-9 38 0" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M4 54c14-7 24-7 38 0s24 7 38 0 24-7 38 0" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity=".6" />
          </svg>
        </div>
      )}
    </div>
  );
}
