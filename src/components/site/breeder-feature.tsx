import Image from "next/image";
import Link from "next/link";
import type { Breeder } from "@/lib/types";
import { publicStorageUrl } from "@/lib/storage";
import { verificationLabel } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { IconArrow, IconPin, IconShield } from "@/components/ui/icons";

export function BreederAvatar({ breeder, size = 64 }: { breeder: Pick<Breeder, "logo_path" | "display_name">; size?: number }) {
  const url = publicStorageUrl("breeder-media", breeder.logo_path);
  const initials = breeder.display_name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return url ? (
    <Image src={url} alt={breeder.display_name} width={size} height={size} className="rounded-2xl object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="flex items-center justify-center rounded-2xl bg-forest-900 font-display text-forest-300" style={{ width: size, height: size, fontSize: size / 2.6 }}>
      {initials}
    </div>
  );
}

export function BreederFeature({ breeder, listingCount }: { breeder: Breeder; listingCount: number }) {
  return (
    <div className="card grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr] md:items-center">
      <BreederAvatar breeder={breeder} size={112} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-2xl sm:text-3xl">{breeder.business_name || breeder.display_name}</h3>
          {breeder.verification_status === "verified" && (
            <Badge tone="green"><IconShield className="size-3.5" /> {verificationLabel.verified}</Badge>
          )}
        </div>
        {breeder.tagline && <p className="text-forest-300">{breeder.tagline}</p>}
        {breeder.description && <p className="max-w-2xl leading-relaxed text-bone-300 line-clamp-4">{breeder.description}</p>}
        <div className="flex flex-wrap items-center gap-4 text-sm text-bone-500">
          {breeder.location && (<span className="inline-flex items-center gap-1.5"><IconPin className="size-4" /> {breeder.location}</span>)}
          {listingCount > 0 && <span>{listingCount} animal{listingCount === 1 ? "" : "s"} available</span>}
        </div>
        <Link href={`/breeders/${breeder.slug}`} className="btn btn-secondary">
          Meet the breeder <IconArrow />
        </Link>
      </div>
    </div>
  );
}
