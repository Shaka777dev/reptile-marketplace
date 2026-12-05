import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnimalCard } from "@/components/site/animal-card";
import { BreederAvatar } from "@/components/site/breeder-feature";
import { Badge } from "@/components/ui/badge";
import { IconPin, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { whatsappLink } from "@/config/site";
import { verificationLabel } from "@/lib/format";
import { getBreederAnimals, getBreederBySlug } from "@/lib/queries";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const b = await getBreederBySlug((await params).slug);
  return b ? { title: b.business_name || b.display_name, description: b.tagline ?? undefined } : { title: "Breeder not found" };
}

export default async function BreederPage({ params }: { params: Params }) {
  const b = await getBreederBySlug((await params).slug);
  if (!b) notFound();
  const animals = await getBreederAnimals(b.id);
  const wa = whatsappLink(`Hi ${b.display_name}, I found you on the reptile marketplace.`, b.whatsapp ?? undefined);

  return (
    <div className="container-page py-12 sm:py-16">
      <header className="card mb-12 grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr]">
        <BreederAvatar breeder={b} size={128} />
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl sm:text-4xl">{b.business_name || b.display_name}</h1>
            {b.verification_status === "verified" ? (
              <Badge tone="green"><IconShield className="size-3.5" /> {verificationLabel.verified}</Badge>
            ) : b.verification_status === "pending" ? (
              <Badge tone="amber">{verificationLabel.pending}</Badge>
            ) : null}
          </div>
          {b.business_name && <p className="text-bone-500">{b.display_name}</p>}
          {b.tagline && <p className="text-lg text-forest-300">{b.tagline}</p>}
          {b.description && <p className="max-w-3xl whitespace-pre-line leading-relaxed text-bone-300">{b.description}</p>}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-sm">
            {b.location && <span className="inline-flex items-center gap-1.5 text-bone-500"><IconPin className="size-4" /> {b.location}</span>}
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><IconWhatsApp className="size-4" /> WhatsApp</a>}
            {b.line_id && <span className="text-bone-500">LINE: <span className="text-bone-100">{b.line_id}</span></span>}
            {b.public_email && <a href={`mailto:${b.public_email}`} className="text-forest-300 hover:underline">{b.public_email}</a>}
          </div>
        </div>
      </header>

      <h2 className="mb-6 text-3xl">Available from {b.display_name}</h2>
      {animals.length === 0 ? (
        <p className="card p-8 text-bone-300">No animals listed right now — message the breeder to ask about upcoming clutches.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {animals.map((a) => <AnimalCard key={a.id} animal={a} />)}
        </div>
      )}
    </div>
  );
}
