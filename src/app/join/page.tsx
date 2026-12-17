import type { Metadata } from "next";
import Link from "next/link";
import { PLANS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { issueFormToken } from "@/lib/form-token";
import { JoinForm } from "./join-form";
import { getTranslator } from "@/lib/lang";
import { PlatformFooter, PlatformHeader } from "@/components/site/platform-chrome";

export const metadata: Metadata = {
  title: `Join as a tour operator · ${siteConfig.name}`,
  description: "Apply for your own booking page with online card and PromptPay payments. Free to start.",
};
export const dynamic = "force-dynamic"; // each visit gets a fresh bot-check token

export default async function JoinPage() {
  const { lang, tr } = await getTranslator();
  return (
    <div className="flex min-h-dvh flex-col">
      <PlatformHeader lang={lang} active="join" />
      <div className="container-page grid max-w-5xl gap-10 py-14 md:grid-cols-[1fr_1.6fr]">
        <aside className="space-y-5 md:sticky md:top-8 md:self-start">
          <p className="eyebrow text-lg">{tr("For tour operators in Thailand")}</p>
          <h1 className="text-4xl sm:text-5xl">{tr("Get your booking page")}</h1>
          <p className="text-ink-700">{tr("Apply in 3 minutes. We check your licence, set up your page with you, and you can start taking bookings and payments from tourists.")}</p>
          <ol className="space-y-4 text-sm text-ink-700">
            {[tr("Send this form with your licence."), tr("We review it within 2 working days."), tr("You get an email to set your password and add your tours.")].map((s, i) => (
              <li key={s} className="flex gap-3"><span className="font-display text-3xl leading-none text-brand">{i + 1}</span><span className="pt-1">{s}</span></li>
            ))}
          </ol>
          <p className="text-sm text-ink-500">{tr("Free to start: no monthly fee, {rate}% only on paid bookings.", { rate: PLANS.starter.rate })} <Link href="/pricing" className="underline">{tr("See pricing")}</Link></p>
        </aside>
        <JoinForm token={issueFormToken()} lang={lang} />
      </div>
      <PlatformFooter lang={lang} />
    </div>
  );
}
