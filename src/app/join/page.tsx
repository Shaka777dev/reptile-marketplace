import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/site/chrome";
import { PLANS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { issueFormToken } from "@/lib/form-token";
import { JoinForm } from "./join-form";
import { getTranslator } from "@/lib/lang";

export const metadata: Metadata = {
  title: `Join as a tour operator · ${siteConfig.name}`,
  description: "Apply for your own booking page with online card and PromptPay payments. Free to start.",
};
export const dynamic = "force-dynamic"; // each visit gets a fresh bot-check token

export default async function JoinPage() {
    const { lang, tr } = await getTranslator();
    return <PageShell name={siteConfig.name} lang={lang} title={tr("Get your booking page")} activity="raft" lead={tr("Apply in 3 minutes. We check your licence, set up your page with you, and you can start taking bookings and payments from tourists.")}>
    <div className="mx-auto grid w-full max-w-[1320px] gap-x-16 gap-y-10 px-[max(5vw,16px)] pb-24 pt-4 md:grid-cols-[1fr_1.7fr]">
      <aside className="h-fit space-y-6 md:sticky md:top-8">
        <h2 className="text-2xl">{tr("What happens next")}</h2>
        <ol className="space-y-5">
          {["Send this form with your licence.", "We review it within 2 working days.", "You get an email to set your password and add your tours."].map((step, i) => <li key={step} className="flex gap-4">
            <span className="font-display text-4xl font-bold italic leading-none text-sea-500">{i + 1}</span>
            <span className="pt-1">{tr(step)}</span>
          </li>)}
        </ol>
        <p className="rounded-xl bg-sunny p-5">
          {tr("Free to start: no monthly fee, {rate}% only on paid bookings.", { rate: PLANS.starter.rate })}
          {" "}
          <Link href="/pricing" className="font-semibold underline">{tr("See pricing")}</Link>
        </p>
      </aside>
      <JoinForm token={issueFormToken()} lang={lang} />
    </div>
  </PageShell>;
}
