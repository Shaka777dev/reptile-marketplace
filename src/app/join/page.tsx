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
      <div className="container-page grid gap-x-20 gap-y-12 py-14 md:grid-cols-[1fr_1.8fr] md:py-24">
        <aside className="h-fit md:sticky md:top-10">
          <h2 className="display text-2xl">{tr("What happens next")}</h2>
          <ol className="mt-6">
            {["Send this form with your licence.", "We review it within 2 working days.", "You get an email to set your password and add your tours."].map((step, i) => (
              <li key={step} className="grid grid-cols-[2.5rem_1fr] border-t border-ink-100 py-4">
                <span className="display nums text-2xl leading-none text-orchid" aria-hidden="true">{i + 1}</span>
                <span className="text-ink-700">{tr(step)}</span>
              </li>
            ))}
          </ol>
          <p className="border-t border-ink-100 pt-5 text-ink-700">
            {tr("Free to start: no monthly fee, {rate}% only on paid bookings.", { rate: PLANS.starter.rate })}{" "}
            <Link href="/pricing" className="link">{tr("See pricing")}</Link>
          </p>
        </aside>
        <JoinForm token={issueFormToken()} lang={lang} />
      </div>
    </PageShell>;
}
