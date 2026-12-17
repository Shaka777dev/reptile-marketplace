import type { Metadata } from "next";
import Link from "next/link";
import { PLANS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { issueFormToken } from "@/lib/form-token";
import { JoinForm } from "./join-form";
import { getTranslator } from "@/lib/lang";
import { LangSwitch } from "@/components/ui/lang-switch";

export const metadata: Metadata = {
  title: `Join as a tour operator · ${siteConfig.name}`,
  description: "Apply for your own booking page with online card and PromptPay payments. Free to start.",
};
export const dynamic = "force-dynamic"; // each visit gets a fresh bot-check token

export default async function JoinPage() {
  const { lang, tr } = await getTranslator();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" className="font-display text-xl">{siteConfig.name}</Link>
          <nav className="flex items-center gap-1">
            <LangSwitch lang={lang} className="mr-1" />
            <Link href="/pricing" className="btn btn-ghost btn-sm">{tr("Pricing")}</Link>
            <Link href="/login" className="btn btn-ghost btn-sm">{tr("Operator login")}</Link>
          </nav>
        </div>
      </header>
      <div className="container-page grid max-w-5xl gap-10 py-12 md:grid-cols-[1fr_1.6fr]">
        <aside className="space-y-4">
          <p className="eyebrow">{tr("For tour operators in Thailand")}</p>
          <h1 className="text-4xl">{tr("Get your booking page")}</h1>
          <p className="text-ink-700">{tr("Apply in 3 minutes. We check your licence, set up your page with you, and you can start taking bookings and payments from tourists.")}</p>
          <ol className="space-y-2 text-sm text-ink-700">
            <li><strong className="text-ink-950">1.</strong> {tr("Send this form with your licence.")}</li>
            <li><strong className="text-ink-950">2.</strong> {tr("We review it within 2 working days.")}</li>
            <li><strong className="text-ink-950">3.</strong> {tr("You get an email to set your password and add your tours.")}</li>
          </ol>
          <p className="text-sm text-ink-500">{tr("Free to start: no monthly fee, {rate}% only on paid bookings.", { rate: PLANS.starter.rate })} <Link href="/pricing" className="underline">{tr("See pricing")}</Link></p>
        </aside>
        <JoinForm token={issueFormToken()} lang={lang} />
      </div>
    </div>
  );
}
