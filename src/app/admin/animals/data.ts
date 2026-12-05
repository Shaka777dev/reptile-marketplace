import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getAnimalFormOptions() {
  const supabase = await createClient();
  const [{ data: breeders }, { data: species }] = await Promise.all([
    supabase.from("breeders").select("id, display_name, status").order("display_name"),
    supabase.from("species").select("*, category:category_id(name)").order("common_name"),
  ]);
  return { breeders: breeders ?? [], species: species ?? [] };
}
