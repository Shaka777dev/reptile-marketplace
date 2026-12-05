import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

/** Current user + profile (cached per request). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, breeder_id")
    .eq("id", user.id)
    .single();
  return { user, profile: (profile as Profile | null) ?? null };
});

export async function requireAdmin() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/admin");
  if (profile?.role !== "admin") redirect("/login?error=forbidden");
  return { user, profile };
}

export async function requireBreeder() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/breeder");
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role !== "breeder" || !profile.breeder_id) redirect("/login?error=forbidden");
  return { user, profile: profile as Profile & { breeder_id: string } };
}

/** For use inside server actions: throws instead of redirecting. */
export async function assertAdmin() {
  const { user, profile } = await getSession();
  if (!user || profile?.role !== "admin") throw new Error("Not authorised");
  return { user, profile };
}
