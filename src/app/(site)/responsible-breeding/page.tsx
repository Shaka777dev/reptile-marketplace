import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Responsible breeding",
  description: "How we review species, breeders and listings before anything goes on sale.",
};

const steps = [
  ["Species review", "Before any species can be listed, an administrator checks its legal status in Thailand — including CITES listing and whether permits are required — and marks it eligible, restricted or prohibited."],
  ["Breeder review", "New breeders are reviewed before they can list. We check identity, facilities and the origin of their breeding stock."],
  ["Listing documentation", "Each animal's breeding records and any required permits are uploaded privately and verified by our team. A listing cannot go live until this is done."],
  ["Ongoing checks", "If a species' legal status changes, its listings are taken down automatically. Breeders who break our rules are suspended."],
];

export default function ResponsibleBreedingPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mb-12 max-w-3xl space-y-4">
        <p className="eyebrow">Responsible breeding</p>
        <h1 className="text-4xl sm:text-5xl">Every listing is checked before it goes live</h1>
        <p className="text-lg leading-relaxed text-bone-300">
          Captive breeding means healthier pets and no pressure on wild populations. Our role is to make sure every animal
          on this marketplace is legally and responsibly bred.
        </p>
      </div>
      <ol className="grid gap-5 md:grid-cols-2">
        {steps.map(([title, text], i) => (
          <li key={title} className="card p-6">
            <span className="font-display text-4xl text-forest-500/60">0{i + 1}</span>
            <h2 className="mb-2 mt-2 font-sans text-lg font-semibold">{title}</h2>
            <p className="text-sm leading-relaxed text-bone-300">{text}</p>
          </li>
        ))}
      </ol>
      <p className="mt-10 text-sm text-bone-500">
        Read our <Link className="text-forest-300 hover:underline" href="/legal/prohibited-species">prohibited species policy</Link> and{" "}
        <Link className="text-forest-300 hover:underline" href="/legal/seller-requirements">seller requirements</Link>.
      </p>
    </div>
  );
}
