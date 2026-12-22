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
  const [{ count: toConfirm }, { count: newEnquiries }, { data: op }, { data: openInvoices }, { count: newApplications }, { count: refundsToCheck }] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "payment_reported"),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    m.operatorId ? supabase.from("operators").select("name, slug").eq("id", m.operatorId).single() : Promise.resolve({ data: null }),
    supabase.from("platform_invoices").select("id, number, due_on, total_thb, status")
      .in("status", m.isAdmin ? ["payment_reported"] : ["open", "payment_reported"]).order("due_on").limit(50),
    m.isAdmin
      ? supabase.from("operator_applications").select("id", { count: "exact", head: true }).eq("status", "submitted")
      : Promise.resolve({ count: 0 }),
    m.isAdmin
      ? supabase.from("commissions").select("id", { count: "exact", head: true }).eq("status", "outstanding").not("refund_claimed_at", "is", null).is("refund_reviewed_at", null)
      : Promise.resolve({ count: 0 }),
  ]);
  const invoices = (openInvoices ?? []) as { id: string; number: string; due_on: string; total_thb: number; status: string }[];
  const today = bangkokToday();
  const overdue = m.isAdmin ? [] : invoices.filter((i) => i.status === "open" && i.due_on < today);
  const late = (i: { due_on: string }) => addDays(i.due_on, PAUSE_AFTER_DAYS) < today;
  const paused = overdue.some(late);
  // They say it's paid and we haven't confirmed it yet: the page stays paused until we do.
  const checking = !m.isAdmin && !paused ? invoices.find((i) => i.status === "payment_reported" && late(i)) : undefined;

  const items = [
    { href: "/manage", label: tr("Overview") },
    { href: "/manage/bookings", label: tr("Bookings"), badge: toConfirm ?? 0 },
    { href: "/manage/calendar", label: tr("Calendar") },
    { href: "/manage/tours", label: tr("Tours") },
    ...(m.isAdmin
      ? [{ href: "/manage/operators", label: "Operators" }, { href: "/manage/applications", label: "Applications", badge: newApplications ?? 0 }]
      : [{ href: `/manage/operators/${m.operatorId}`, label: tr("Settings & payments") }]),
    { href: "/manage/commission", label: m.isAdmin ? "Commission" : tr("Statements"), badge: refundsToCheck ?? 0 },
    { href: "/manage/invoices", label: tr("Invoices"), badge: m.isAdmin ? invoices.length : invoices.filter((i) => i.status === "open").length },
    { href: "/manage/enquiries", label: tr("Enquiries"), badge: newEnquiries ?? 0 },
    { href: "/manage/account", label: tr("My account") },
  ];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-ink-100 bg-mist p-4 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-5">
        <div className="mb-4 lg:mb-8">
          <p className="text-lg font-semibold leading-tight tracking-[-0.015em] text-ink-950">{op?.name ?? siteConfig.name}</p>
          <p className="mt-1 text-[15px] text-ink-500">{m.isAdmin ? "Administrator" : tr("Operator dashboard")}</p>
        </div>
        <ManageNav items={items} />
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-300 pt-4 text-[15px] text-ink-700 lg:mt-6 lg:block lg:space-y-2 lg:pt-6">
          <LangSwitch lang={lang} />
          <p className="hidden truncate lg:block">{m.email}</p>
          {op?.slug && <Link href={`/${op.slug}`} target="_blank" className="block hover:underline">{tr("View my booking page")}</Link>}
          <form action="/auth/signout" method="post"><button className="hover:underline">{tr("Sign out")}</button></form>
        </div>
      </aside>
      <main className="min-w-0 max-w-[1240px] px-4 py-8 sm:px-10 sm:py-10">
        {checking && (
          <Link href={`/manage/invoices/${checking.id}`} className="note note-wait mb-6 block">
            <strong>{tr("Online booking is paused while we check your payment.")}</strong> {tr("It reopens as soon as we confirm the money has arrived.")}
          </Link>
        )}
        {overdue.length > 0 && (
          <Link href={overdue.length === 1 ? `/manage/invoices/${overdue[0].id}` : "/manage/invoices"}
            className={`note mb-6 block ${paused ? "note-bad" : "note-wait"}`}>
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
