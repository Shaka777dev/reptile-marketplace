import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteTourAction, setTourFeaturedAction } from "@/app/actions/manage";
import { ImageManager } from "@/components/manage/image-manager";
import { TourForm } from "@/components/manage/tour-form";
import { Notice, PageHeader } from "@/components/manage/ui";
import { TourStatusBadge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Tour, TourImage } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; notice?: string }> };

export default async function EditTourPage({ params, searchParams }: Props) {
  const m = await requireManager();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: tour }, { data: images }, { data: operators }] = await Promise.all([
    supabase.from("tours").select("*, operator:operator_id(slug, name)").eq("id", id).maybeSingle(),
    supabase.from("tour_images").select("*").eq("tour_id", id).order("sort_order"),
    supabase.from("operators").select("id, name").order("name"),
  ]);
  if (!tour) notFound();
  const t = tour as Tour & { operator: { slug: string; name: string } };
  const publicUrl = `/${t.operator.slug}/${t.slug}`;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/manage/tours" className="text-sm text-ink-500 hover:text-ink-950">← Tours</Link>
        <PageHeader title={t.title} description={m.isAdmin ? t.operator.name : undefined}>
          <TourStatusBadge status={t.status} />
          {t.status === "active" && <Link href={publicUrl} target="_blank" className="btn btn-secondary btn-sm">View live ↗</Link>}
        </PageHeader>
        {sp.created && <Notice>Tour created. Add photos, then set it to Live.</Notice>}
        {sp.notice === "archived" && <Notice tone="amber">This tour has bookings, so it was archived instead of deleted.</Notice>}
      </div>

      <section className="card p-6">
        <h2 className="mb-4 text-xl">Photos</h2>
        <ImageManager tourId={t.id} operatorId={t.operator_id} images={(images ?? []) as TourImage[]} altBase={t.title} />
      </section>

      <section className="card p-6"><TourForm tour={t} operators={operators ?? []} fixedOperatorId={m.isAdmin ? null : m.operatorId} /></section>

      {m.isAdmin && (
        <form action={setTourFeaturedAction.bind(null, t.id, !t.is_featured)} className="card flex items-center justify-between p-5">
          <p className="text-sm">{t.is_featured ? "Featured at the top of the operator's page." : "Not featured."}</p>
          <SubmitButton className="btn btn-secondary btn-sm">{t.is_featured ? "Unfeature" : "Feature"}</SubmitButton>
        </form>
      )}

      <section className="rounded-2xl border border-red-200 p-6">
        <h2 className="mb-2 text-lg">Delete tour</h2>
        <p className="mb-4 text-sm text-ink-500">Tours with bookings are archived instead, so booking history is kept.</p>
        <form action={deleteTourAction.bind(null, t.id)}><SubmitButton className="btn btn-danger" confirm="Delete this tour?" pendingText="Deleting…">Delete tour</SubmitButton></form>
      </section>
    </div>
  );
}
