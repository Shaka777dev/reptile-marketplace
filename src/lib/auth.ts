import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null };
  const { data } = await supabase.from("profiles").select("id, full_name, role, operator_id").eq("id", user.id).single();
  return { user, profile: (data as Profile | null) ?? null };
});

export type Manager = { userId: string; email: string | null; isAdmin: boolean; operatorId: string | null };

/** Admin or operator. Redirects otherwise. */
export async function requireManager(): Promise<Manager> {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/manage");
  if (profile?.role === "admin") return { userId: user.id, email: user.email ?? null, isAdmin: true, operatorId: null };
  if (profile?.role === "operator" && profile.operator_id) {
    return { userId: user.id, email: user.email ?? null, isAdmin: false, operatorId: profile.operator_id };
  }
  redirect("/login?error=forbidden");
}

export async function requireAdmin() {
  const m = await requireManager();
  if (!m.isAdmin) redirect("/manage");
  return m;
}

/** For server actions: throws instead of redirecting. */
export async function assertManager(): Promise<Manager> {
  const { user, profile } = await getSession();
  if (user && profile?.role === "admin") return { userId: user.id, email: user.email ?? null, isAdmin: true, operatorId: null };
  if (user && profile?.role === "operator" && profile.operator_id) {
    return { userId: user.id, email: user.email ?? null, isAdmin: false, operatorId: profile.operator_id };
  }
  throw new Error("Not authorised");
}

export async function assertAdmin() {
  const m = await assertManager();
  if (!m.isAdmin) throw new Error("Not authorised");
  return m;
}

/** Throws unless the manager may act on this operator. */
export function assertCanManage(m: Manager, operatorId: string) {
  if (!m.isAdmin && m.operatorId !== operatorId) throw new Error("Not authorised");
}
