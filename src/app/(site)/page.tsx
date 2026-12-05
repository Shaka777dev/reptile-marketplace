import Link from "next/link";
import { AnimalCard } from "@/components/site/animal-card";
import { BreederFeature } from "@/components/site/breeder-feature";
import { SectionHeading } from "@/components/site/section-heading";
import { IconArrow, IconDoc, IconLeaf, IconQr, IconShield, IconWhatsApp } from "@/components/ui/icons";
import { siteConfig, whatsappLink } from "@/config/site";
import { getBreederAnimals, getFeaturedAnimals, getFeaturedBreeder } from "@/lib/queries";

export const revalidate = 60;

const reasons = [
  { icon: IconShield, title: "Reviewed breeders", text: "Every breeder is checked by our team before they can list. You always know exactly who bred your animal." },
  { icon: IconDoc, title: "Documented animals", text: "Listings only go live after species eligibility and breeding documentation have been reviewed." },
  { icon: IconQr, title: "Simple, direct payment", text: "Pay the breeder directly by PromptPay QR. Your order is only marked paid once receipt is verified." },
  { icon: IconLeaf, title: "Captive-bred only", text: "No wild-caught animals. We support responsible breeding that takes pressure off wild populations." },
];

export default async function HomePage() {
  const [featured, breeder] = await Promise.all([getFeaturedAnimals(6), getFeaturedBreeder()]);
  const breederListings = breeder ? (await getBreederAnimals(breeder.id)).filter((a) => a.status === "available").length : 0;
  const wa = whatsappLink("Hi, I'm interested in a reptile from your marketplace.");

  return (
    <>
      {/* 1–4. Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          className="absolute inset-0 -z-10 bg-cover bg-center"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgb(14 16 14 / 0.95) 0%, rgb(14 16 14 / 0.75) 45%, rgb(14 16 14 / 0.25) 100%), url(/images/hero.jpg), radial-gradient(900px 500px at 80% 30%, rgb(58 117 80 / 0.35), transparent 70%)",
          }}
          role="img"
          aria-label="Captive-bred python resting on a branch"
        />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-ink-900 to-transparent" />
        <div className="container-page flex min-h-[78vh] flex-col justify-center py-24 sm:min-h-[82vh]">
          <div className="reveal max-w-2xl space-y-6">
            <p className="eyebrow">Thailand&apos;s specialist reptile marketplace</p>
            <h1 className="text-4xl leading-[1.05] sm:text-6xl">
              Captive-bred reptiles from breeders you can trust.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-bone-300">
              {siteConfig.name} connects keepers across Thailand with reviewed, specialist breeders. Every animal is
              captive bred, documented and listed with full details — so you know exactly what you&apos;re bringing home.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/marketplace" className="btn btn-primary px-6 py-3 text-base">
                Browse available reptiles <IconArrow />
              </Link>
              <Link href="/responsible-breeding" className="btn btn-secondary px-6 py-3 text-base">
                How we vet listings
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Featured animals */}
      {featured.length > 0 && (
        <section className="container-page py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow="Available now" title="Featured animals">
              Hand-picked from our breeders&apos; current availability.
            </SectionHeading>
            <Link href="/marketplace" className="btn btn-ghost mb-10">View all <IconArrow /></Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((a, i) => <AnimalCard key={a.id} animal={a} priority={i < 3} />)}
          </div>
        </section>
      )}

      {/* 6. Featured breeder */}
      {breeder && (
        <section className="container-page py-20">
          <SectionHeading eyebrow="Featured breeder" title="Bred with care, by specialists" />
          <BreederFeature breeder={breeder} listingCount={breederListings} />
        </section>
      )}

      {/* 7. Why buy through the marketplace */}
      <section className="container-page py-20">
        <SectionHeading eyebrow="Why buy with us" title="A safer way to buy reptiles in Thailand" align="center">
          Buying through social media groups can be a gamble. We add the checks that should always be there.
        </SectionHeading>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <div className="mb-4 inline-flex rounded-xl bg-forest-900/70 p-2.5 text-forest-300"><Icon /></div>
              <h3 className="mb-2 font-sans text-base font-semibold">{title}</h3>
              <p className="text-sm leading-relaxed text-bone-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Responsible captive breeding */}
      <section className="container-page py-20">
        <div className="card relative overflow-hidden p-8 sm:p-12">
          <div className="absolute -right-24 -top-24 size-80 rounded-full bg-forest-600/15 blur-3xl" aria-hidden="true" />
          <div className="relative grid gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="eyebrow">Responsible captive breeding</p>
              <h2 className="text-3xl sm:text-4xl">Good for keepers. Better for wild populations.</h2>
              <p className="leading-relaxed text-bone-300">
                Captive-bred reptiles are healthier, better adjusted to life in an enclosure and don&apos;t take animals
                from the wild. We only list species an administrator has reviewed for legal sale in Thailand, and only
                after the breeder&apos;s documentation has been checked.
              </p>
              <Link href="/responsible-breeding" className="btn btn-secondary">Read our standards <IconArrow /></Link>
            </div>
            <ul className="space-y-3 self-center text-sm text-bone-300">
              {[
                "Captive-bred animals only — no wild-caught stock",
                "Species legality reviewed before any listing goes live",
                "Breeding records and permits checked by our team",
                "Hatch dates, sex and origin shown on every listing",
                "Breeders who break our rules are removed",
              ].map((t) => (
                <li key={t} className="flex gap-3 rounded-xl border border-bone-100/6 bg-ink-950/40 px-4 py-3">
                  <span className="mt-0.5 text-forest-400">✓</span> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 9. Contact & WhatsApp */}
      <section className="container-page py-20">
        <div className="grid items-center gap-8 rounded-3xl bg-gradient-to-br from-forest-700 to-forest-900 p-8 sm:p-12 md:grid-cols-[1.5fr_1fr]">
          <div className="space-y-3">
            <h2 className="text-3xl text-bone-50 sm:text-4xl">Questions before you buy?</h2>
            <p className="max-w-xl text-bone-100/85">
              Ask about care, feeding, delivery or a specific animal. We usually reply the same day — in English or Thai.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-bone-50 px-6 py-3 text-base text-ink-950 hover:bg-white">
                <IconWhatsApp /> Chat on WhatsApp
              </a>
            )}
            <Link href="/contact" className="btn border border-bone-50/40 px-6 py-3 text-base text-bone-50 hover:bg-bone-50/10">
              Send an enquiry
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
