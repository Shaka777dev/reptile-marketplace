import type { Metadata } from "next";
import { BreederFeature } from "@/components/site/breeder-feature";
import { getActiveBreeders } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Breeders", description: "Meet the reviewed reptile breeders selling through our marketplace." };

export default async function BreedersPage() {
  const breeders = await getActiveBreeders();
  const supabase = await createClient();
  const { data: counts } = await supabase.from("animals").select("breeder_id").eq("status", "available");
  const countFor = (id: string) => (counts ?? []).filter((c: { breeder_id: string }) => c.breeder_id === id).length;

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mb-10 max-w-2xl space-y-3">
        <p className="eyebrow">Our breeders</p>
        <h1 className="text-4xl sm:text-5xl">Specialists, not resellers</h1>
        <p className="text-bone-300">
          Every breeder on our marketplace is reviewed before they can list, and every listing is checked before it goes live.
        </p>
      </div>
      <div className="space-y-6">
        {breeders.map((b) => <BreederFeature key={b.id} breeder={b} listingCount={countFor(b.id)} />)}
      </div>
    </div>
  );
}
