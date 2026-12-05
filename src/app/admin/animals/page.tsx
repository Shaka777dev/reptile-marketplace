import Link from "next/link";
import { PageHeader } from "@/components/admin/stat";
import { AnimalStatusBadge, Badge } from "@/components/ui/badge";
import { animalTitle, documentStatusLabel, formatDate, formatTHB } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Animal } from "@/lib/types";

type Row = Animal & { species: { common_name: string } | null; breeder: { display_name: string } | null; images: { storage_path: string }[] };
type SP = Promise<{ status?: string; breeder?: string; q?: string; deleted?: string }>;

const STATUSES = ["pending_approval", "available", "reserved", "sold", "unavailable"];

export default async function AdminAnimalsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("animals")
    .select("*, species:species_id(common_name), breeder:breeder_id(display_name), images:animal_images(storage_path)")
    .order("created_at", { ascending: false }).limit(300);
  if (sp.status && STATUSES.includes(sp.status)) q = q.eq("status", sp.status);
  if (sp.breeder) q = q.eq("breeder_id", sp.breeder);
  if (sp.q) {
    const t = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`reference_code.ilike.%${t}%,name.ilike.%${t}%,morph.ilike.%${t}%`);
  }
  const [{ data }, { data: breeders }] = await Promise.all([q, supabase.from("breeders").select("id, display_name").order("display_name")]);
  const rows = (data ?? []) as Row[];

  return (
    <div>
      <PageHeader title="Animals" description={`${rows.length} listing${rows.length === 1 ? "" : "s"}`}>
        <Link href="/admin/animals/new" className="btn btn-primary btn-sm">Add animal</Link>
      </PageHeader>
      {sp.deleted && <p className="mb-4 rounded-xl bg-forest-900/40 p-3 text-sm text-forest-300">Listing deleted.</p>}

      <form className="mb-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Search ref, name, morph" className="input w-56" />
        <select name="status" defaultValue={sp.status ?? ""} className="input w-48">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <select name="breeder" defaultValue={sp.breeder ?? ""} className="input w-48">
          <option value="">All breeders</option>
          {(breeders ?? []).map((b) => <option key={b.id} value={b.id}>{b.display_name}</option>)}
        </select>
        <button className="btn btn-secondary">Filter</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Animal</th><th>Breeder</th><th>Price</th><th>Docs</th><th>Status</th><th>Added</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-bone-500">No listings found.</td></tr>}
            {rows.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link href={`/admin/animals/${a.id}`} className="font-medium text-bone-50 hover:text-forest-300">{animalTitle(a)}</Link>
                  <div className="text-xs text-bone-500">{a.species?.common_name} · <span className="font-mono">{a.reference_code}</span> · {a.images.length} photo{a.images.length === 1 ? "" : "s"}</div>
                  {a.is_demo && <Badge tone="amber">Demo</Badge>}
                </td>
                <td className="text-bone-300">{a.breeder?.display_name}</td>
                <td>{formatTHB(a.price_thb)}</td>
                <td className="text-xs text-bone-300">{documentStatusLabel[a.documentation_status]}</td>
                <td><AnimalStatusBadge status={a.status} /></td>
                <td className="text-bone-500">{formatDate(a.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
