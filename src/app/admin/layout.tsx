import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/site/logo";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  const supabase = await createClient();
  const [{ count: pendingOrders }, { count: newEnquiries }, { count: pendingAnimals }] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).in("status", ["new_enquiry", "awaiting_payment", "payment_reported"]),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("animals").select("id", { count: "exact", head: true }).eq("status", "pending_approval"),
  ]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-bone-100/8 bg-ink-950/70 p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r">
        <div className="mb-4 flex items-center justify-between lg:mb-8 lg:block">
          <Logo />
          <p className="hidden pt-1 text-xs uppercase tracking-widest text-bone-500 lg:block">Administration</p>
        </div>
        <AdminNav badges={{ "/admin/orders": pendingOrders ?? 0, "/admin/enquiries": newEnquiries ?? 0, "/admin/animals": pendingAnimals ?? 0 }} />
        <div className="mt-6 hidden space-y-2 border-t border-bone-100/8 pt-6 text-xs text-bone-500 lg:block">
          <p className="truncate">{user.email}</p>
          <Link href="/" className="block hover:text-bone-100">View site →</Link>
          <form action="/auth/signout" method="post"><button className="hover:text-bone-100">Sign out</button></form>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  );
}
