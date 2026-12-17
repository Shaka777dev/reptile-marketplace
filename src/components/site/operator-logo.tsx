import Image from "next/image";
import type { Operator } from "@/lib/types";
import { publicStorageUrl } from "@/lib/storage";

export function OperatorLogo({ operator, size = 44 }: { operator: Pick<Operator, "name" | "logo_path">; size?: number }) {
  const url = publicStorageUrl("operator-media", operator.logo_path);
  if (url) return <Image src={url} alt={operator.name} width={size} height={size} className="rounded-xl border-2 border-ink-950 bg-paper object-cover" style={{ width: size, height: size }} />;
  const initials = operator.name.replace(/\(.*?\)/g, "").split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex items-center justify-center rounded-xl border-2 border-ink-950 bg-brand font-display text-white" style={{ width: size, height: size, fontSize: size / 2.5 }}>
      {initials}
    </div>
  );
}
