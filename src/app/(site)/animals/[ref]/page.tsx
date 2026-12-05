import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/site/gallery";
import { BreederAvatar } from "@/components/site/breeder-feature";
import { AnimalStatusBadge, Badge } from "@/components/ui/badge";
import { IconArrow, IconDoc, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { whatsappLink } from "@/config/site";
import { ageFromHatch, animalTitle, formatDate, formatTHB, sexLabel, verificationLabel } from "@/lib/format";
import { getAnimalByReference } from "@/lib/queries";
import { publicStorageUrl } from "@/lib/storage";

type Params = Promise<{ ref: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { ref } = await params;
  const a = await getAnimalByReference(ref);
  if (!a) return { title: "Animal not found" };
  const title = `${a.species.common_name} — ${animalTitle(a)}`;
  const img = publicStorageUrl("animal-images", a.images[0]?.storage_path);
  return {
    title,
    description: `${sexLabel[a.sex]} ${a.species.common_name}${a.morph ? ` (${a.morph})` : ""}, captive bred by ${a.breeder.display_name}. ${formatTHB(a.price_thb)}.`,
    openGraph: img ? { images: [img] } : undefined,
  };
}

export default async function AnimalPage({ params }: { params: Params }) {
  const { ref } = await params;
  const a = await getAnimalByReference(ref);
  if (!a) notFound();

  const title = animalTitle(a);
  const images = a.images
    .map((img) => ({ id: img.id, url: publicStorageUrl("animal-images", img.storage_path)!, alt: img.alt_text || `${a.species.common_name} ${title}` }))
    .filter((i) => i.url);
  const waNumber = a.breeder.whatsapp || undefined;
  const wa = whatsappLink(`Hi, I'm interested in ${a.species.common_name} ${title} (${a.reference_code}).`, waNumber ?? undefined);

  const facts: [string, React.ReactNode][] = [
    ["Reference", <span key="r" className="font-mono">{a.reference_code}</span>],
    ["Common name", a.species.common_name],
    ["Scientific name", <em key="s">{a.species.scientific_name}</em>],
    ["Category", a.species.category?.name ?? "—"],
    ["Morph / colour", a.morph || "Normal"],
    ["Sex", sexLabel[a.sex]],
    [a.hatch_date ? "Hatch date" : "Estimated age", a.hatch_date ? `${formatDate(a.hatch_date)} (${ageFromHatch(a.hatch_date)})` : a.estimated_age || "Unknown"],
    ["Captive bred", a.captive_bred ? "Yes" : "No"],
  ];
  if (a.origin_country && a.origin_verified) facts.push(["Country of origin", `${a.origin_country} (verified)`]);

  return (
    <div className="container-page py-10 sm:py-14">
      <nav className="mb-6 text-sm text-bone-500" aria-label="Breadcrumb">
        <Link href="/marketplace" className="hover:text-bone-100">Marketplace</Link>
        <span className="mx-2">/</span>
        <span className="text-bone-300">{a.species.common_name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <Gallery images={images} fallbackAlt={`${a.species.common_name} ${title}`} />

        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <AnimalStatusBadge status={a.status} />
              {a.documentation_status === "verified" && <Badge tone="green"><IconDoc className="size-3.5" /> Documents checked</Badge>}
              {a.is_demo && <Badge tone="amber">Demo listing — not for sale</Badge>}
            </div>
            <p className="eyebrow">{a.species.common_name}</p>
            <h1 className="text-4xl leading-tight">{title}{a.morph && <span className="text-bone-500"> · {a.morph}</span>}</h1>
            <p className="font-display text-3xl text-bone-50">{formatTHB(a.price_thb)}</p>
          </div>

          {a.status === "available" ? (
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href={`/animals/${a.reference_code}/order`} className="btn btn-primary flex-1 py-3 text-base">
                Buy / reserve this animal <IconArrow />
              </Link>
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary py-3">
                  <IconWhatsApp className="size-4" /> Ask a question
                </a>
              )}
            </div>
          ) : (
            <div className="card p-5 text-sm text-bone-300">
              {a.status === "sold" ? "This animal has found a new home. " : "This animal is currently reserved. "}
              <Link href={`/marketplace?species=${a.species.slug}`} className="text-forest-300 underline-offset-4 hover:underline">
                See other {a.species.common_name}s
              </Link>
            </div>
          )}

          <dl className="card divide-y divide-bone-100/6">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-4 px-5 py-3 text-sm">
                <dt className="text-bone-500">{k}</dt>
                <dd className="text-bone-100">{v}</dd>
              </div>
            ))}
          </dl>

          <Link href={`/breeders/${a.breeder.slug}`} className="card flex items-center gap-4 p-5 transition hover:border-forest-500/40">
            <BreederAvatar breeder={a.breeder} size={56} />
            <div className="flex-1">
              <p className="text-xs uppercase tracking-wider text-bone-500">Bred by</p>
              <p className="font-semibold text-bone-50">{a.breeder.display_name}</p>
              <p className="text-xs text-bone-500">{a.breeder.location}</p>
            </div>
            {a.breeder.verification_status === "verified" && (
              <Badge tone="green"><IconShield className="size-3.5" /> {verificationLabel.verified}</Badge>
            )}
          </Link>
        </div>
      </div>

      {a.description && (
        <section className="mt-14 max-w-3xl">
          <h2 className="mb-4 text-2xl">About this animal</h2>
          <div className="whitespace-pre-line leading-relaxed text-bone-300">{a.description}</div>
        </section>
      )}

      <section className="mt-10 max-w-3xl rounded-2xl border border-bone-100/8 p-5 text-sm leading-relaxed text-bone-500">
        <strong className="text-bone-300">Before you buy:</strong> reptiles are a long-term commitment. Make sure you have a
        suitable, secure enclosure set up before collection and that you understand this species&apos; care needs. See our{" "}
        <Link className="text-forest-300 hover:underline" href="/legal/animal-welfare">animal welfare policy</Link>.
      </section>
    </div>
  );
}
