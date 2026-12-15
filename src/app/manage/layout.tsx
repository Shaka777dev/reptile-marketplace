import type { Metadata } from "next";
import Link from "next/link";
import { ManageNav } from "@/components/manage/nav";
import { PAUSE_AFTER_DAYS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { addDays, bangkokToday } from "@/lib/format";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { LangSwitch } from "@/components/ui/lang-switch";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: `Dashboard · ${siteConfig.name}`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ManageLayout({ children }: { children: React.ReactNode }) {
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  const supabase = await createClient();
  const [{ count: toConfirm }, { count: newEnquiries }, { data: op }, { data: openInvoices }, { count: newApplications }] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "payment_reported"),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    m.operatorId ? supabase.from("operators").select("name, slug").eq("id", m.operatorId).single() : Promise.resolve({ data: null }),
    supabase.from("platform_invoices").select("id, number, due_on, total_thb, status")
      .in("status", m.isAdmin ? ["payment_reported"] : ["open"]).order("due_on").limit(50),
    m.isAdmin
      ? supabase.from("operator_applications").select("id", { count: "exact", head: true }).eq("status", "submitted")
      : Promise.resolve({ count: 0 }),
  ]);
  const invoices = (openInvoices ?? []) as { id: string; number: string; due_on: string; total_thb: number; status: string }[];
  const today = bangkokToday();
  const overdue = m.isAdmin ? [] : invoices.filter((i) => i.due_on < today);
  const paused = overdue.some((i) => addDays(i.due_on, PAUSE_AFTER_DAYS) < today);

  const items = [
    { href: "/manage", label: tr("Overview") },
    { href: "/manage/bookings", label: tr("Bookings"), badge: toConfirm ?? 0 },
    { href: "/manage/calendar", label: tr("Calendar") },
    { href: "/manage/tours", label: tr("Tours") },
    ...(m.isAdmin
      ? [{ href: "/manage/operators", label: "Operators" }, { href: "/manage/applications", label: "Applications", badge: newApplications ?? 0 }]
      : [{ href: `/manage/operators/${m.operatorId}`, label: tr("Settings & payments") }]),
    { href: "/manage/commission", label: m.isAdmin ? "Commission" : tr("Statements") },
    { href: "/manage/invoices", label: tr("Invoices"), badge: invoices.length },
    { href: "/manage/enquiries", label: tr("Enquiries"), badge: newEnquiries ?? 0 },
    { href: "/manage/account", label: tr("My account") },
  ];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-ink-100 bg-white p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r">
        <div className="mb-4 lg:mb-8">
          <p className="font-display text-xl leading-tight">{op?.name ?? siteConfig.name}</p>
          <p className="text-xs uppercase tracking-widest text-ink-500">{m.isAdmin ? "Administrator" : tr("Operator dashboard")}</p>
        </div>
        <ManageNav items={items} />
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-100 pt-4 text-xs text-ink-500 lg:mt-6 lg:block lg:space-y-2 lg:pt-6">
          <LangSwitch lang={lang} />
          <p className="hidden truncate lg:block">{m.email}</p>
          {op?.slug && <Link href={`/${op.slug}`} target="_blank" className="block hover:text-ink-950">{tr("View my booking page")} ↗</Link>}
          <form action="/auth/signout" method="post"><button className="hover:text-ink-950">{tr("Sign out")}</button></form>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">
        {overdue.length > 0 && (
          <Link href={overdue.length === 1 ? `/manage/invoices/${overdue[0].id}` : "/manage/invoices"}
            className={`mb-6 block rounded-2xl p-4 text-sm ${paused ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
            <strong>{paused ? tr("Online booking is paused.") : tr("You have an overdue invoice.")}</strong>{" "}
            {paused
              ? tr("Customers can't book on your page until your BeyondStride invoice is paid. Tap here to pay. It reopens as soon as we confirm payment.")
              : tr("Please pay {numbers} to keep your booking page open. Tap here to pay by PromptPay.", { numbers: overdue.map((i) => i.number).join(", ") })}
          </Link>
        )}
        {children}
      </main>
    </div>
  );
}
