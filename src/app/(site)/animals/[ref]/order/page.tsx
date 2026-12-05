import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnimalImage } from "@/components/site/animal-image";
import { OrderForm } from "@/components/site/order-form";
import { animalTitle, formatTHB, sexLabel } from "@/lib/format";
import { getAnimalByReference } from "@/lib/queries";

export const metadata: Metadata = { title: "Reserve animal", robots: { index: false } };

export default async function OrderStartPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const a = await getAnimalByReference(ref);
  if (!a) notFound();
  const title = animalTitle(a);
  const summary = `${a.species.common_name} · ${title} (${a.reference_code}) — ${formatTHB(a.price_thb)} from ${a.breeder.display_name}`;

  return (
    <div className="container-page max-w-5xl py-12">
      <Link href={`/animals/${a.reference_code}`} className="text-sm text-bone-500 hover:text-bone-100">← Back to listing</Link>
      <h1 className="mb-8 mt-4 text-4xl">Reserve {title}</h1>

      {a.status !== "available" ? (
        <div className="card p-8">
          <p className="mb-4 text-bone-300">Sorry — this animal is no longer available.</p>
          <Link href="/marketplace" className="btn btn-primary">Browse other animals</Link>
        </div>
      ) : (
        <div className="grid gap-10 md:grid-cols-[1fr_1.2fr]">
          <aside className="space-y-4">
            <div className="card overflow-hidden">
              <AnimalImage path={a.images[0]?.storage_path} alt={title} className="aspect-[4/3]" />
              <div className="space-y-1 p-5">
                <p className="text-xs uppercase tracking-wider text-forest-400">{a.species.common_name}</p>
                <p className="text-lg font-semibold">{title}{a.morph && ` · ${a.morph}`}</p>
                <p className="text-sm text-bone-500">{sexLabel[a.sex]} · Bred by {a.breeder.display_name}</p>
                <p className="pt-2 font-display text-2xl">{formatTHB(a.price_thb)}</p>
              </div>
            </div>
            <ol className="card space-y-3 p-5 text-sm text-bone-300">
              <li><strong className="text-bone-100">1.</strong> Enter your details — no account needed.</li>
              <li><strong className="text-bone-100">2.</strong> We hold the animal for you for 24 hours.</li>
              <li><strong className="text-bone-100">3.</strong> Pay the breeder directly by PromptPay QR.</li>
              <li><strong className="text-bone-100">4.</strong> Once receipt is verified, the breeder arranges handover.</li>
            </ol>
            {a.is_demo && (
              <p className="rounded-xl border border-amber-glow/40 bg-amber-glow/10 p-4 text-sm text-amber-glow">
                This is a demonstration listing for testing. Do not send real money.
              </p>
            )}
          </aside>
          <div className="card p-6 sm:p-8">
            <OrderForm animalId={a.id} summary={summary} />
          </div>
        </div>
      )}
    </div>
  );
}
