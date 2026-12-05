import Link from "next/link";
import { notFound } from "next/navigation";
import { approveAnimalAction, deleteAnimalAction } from "@/app/actions/admin";
import { AnimalForm } from "@/components/admin/animal-form";
import { DocumentList, type DocRow } from "@/components/admin/document-list";
import { DocumentUploader } from "@/components/admin/document-uploader";
import { ImageManager } from "@/components/admin/image-manager";
import { PageHeader } from "@/components/admin/stat";
import { ActionForm } from "@/components/ui/action-form";
import { AnimalStatusBadge, Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { animalTitle, eligibilityLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Animal, AnimalImage, Species } from "@/lib/types";
import { getAnimalFormOptions } from "../data";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; notice?: string }> };

export default async function EditAnimalPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created, notice } = await searchParams;
  const supabase = await createClient();
  const [{ data: animal }, { data: images }, { data: docs }, options] = await Promise.all([
    supabase.from("animals").select("*, species:species_id(*), breeder:breeder_id(status, display_name)").eq("id", id).maybeSingle(),
    supabase.from("animal_images").select("*").eq("animal_id", id).order("sort_order"),
    supabase.from("documents").select("*").eq("animal_id", id).order("created_at", { ascending: false }),
    getAnimalFormOptions(),
  ]);
  if (!animal) notFound();
  const a = animal as Animal & { species: Species; breeder: { status: string; display_name: string } };

  const checks = [
    { ok: a.species.eligibility === "eligible" && a.species.is_active, label: `Species eligible (${eligibilityLabel[a.species.eligibility]})`, fix: "/admin/catalogue" },
    { ok: a.documentation_status === "verified", label: "Documentation verified" },
    { ok: a.captive_bred, label: "Captive bred" },
    { ok: a.breeder.status === "active", label: `Breeder active (${a.breeder.status})`, fix: `/admin/breeders/${a.breeder_id}` },
    { ok: (images ?? []).length > 0, label: "At least one photo (recommended)", soft: true },
  ];
  const canApprove = checks.every((c) => c.ok || c.soft);

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <Link href="/admin/animals" className="text-sm text-bone-500 hover:text-bone-100">← Animals</Link>
        <PageHeader title={animalTitle(a)} description={`${a.species.common_name} · ${a.reference_code}`}>
          <AnimalStatusBadge status={a.status} />
          {a.is_demo && <Badge tone="amber">Demo</Badge>}
          {a.approved_at && ["available", "reserved", "sold"].includes(a.status) && (
            <Link href={`/animals/${a.reference_code}`} target="_blank" className="btn btn-secondary btn-sm">View live ↗</Link>
          )}
        </PageHeader>
        {created && <p className="mb-4 rounded-xl bg-forest-900/40 p-3 text-sm text-forest-300">Listing created. Add photos and documents, then approve.</p>}
        {notice === "kept" && <p className="mb-4 rounded-xl bg-amber-glow/10 p-3 text-sm text-amber-glow">This animal is part of an order, so it was hidden instead of deleted.</p>}
        {notice === "delete-failed" && <p className="mb-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">Could not delete this listing.</p>}
      </div>

      {a.status === "pending_approval" && (
        <section className="card p-6">
          <h2 className="mb-4 text-xl">Approval checklist</h2>
          <ul className="mb-5 space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <span className={c.ok ? "text-forest-400" : c.soft ? "text-amber-glow" : "text-danger"}>{c.ok ? "✓" : c.soft ? "!" : "✗"}</span>
                {c.label}
                {!c.ok && c.fix && <Link href={c.fix} className="text-xs text-forest-300 hover:underline">fix →</Link>}
              </li>
            ))}
          </ul>
          {canApprove ? (
            <ActionForm action={approveAnimalAction.bind(null, a.id)} submitLabel="Approve & publish" className="space-y-3" />
          ) : (
            <p className="text-sm text-bone-500">Complete the required checks to approve this listing.</p>
          )}
        </section>
      )}

      <section className="card p-6">
        <h2 className="mb-4 text-xl">Photos</h2>
        <ImageManager animalId={a.id} breederId={a.breeder_id} images={(images ?? []) as AnimalImage[]} altBase={`${a.species.common_name} ${animalTitle(a)}`} />
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-xl">Documents</h2>
        <p className="mb-4 text-sm text-bone-500">Private — never shown publicly. Breeding records, permits, CITES certificates.</p>
        <DocumentList docs={(docs ?? []) as DocRow[]} />
        <div className="mt-6 border-t border-bone-100/8 pt-6"><DocumentUploader breederId={a.breeder_id} animalId={a.id} /></div>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-xl">Details</h2>
        <AnimalForm animal={a} options={options} />
      </section>

      <section className="rounded-2xl border border-danger/30 p-6">
        <h2 className="mb-2 text-lg">Delete listing</h2>
        <p className="mb-4 text-sm text-bone-500">Permanently removes the listing and its photos. Animals linked to orders are hidden instead.</p>
        <form action={deleteAnimalAction.bind(null, a.id)}>
          <SubmitButton className="btn btn-danger" confirm="Delete this listing permanently?" pendingText="Deleting…">Delete listing</SubmitButton>
        </form>
      </section>
    </div>
  );
}
