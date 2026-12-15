import type { Metadata } from "next";
import Link from "next/link";
import { PLANS } from "@/config/pricing";
import { siteConfig } from "@/config/site";
import { issueFormToken } from "@/lib/form-token";
import { JoinForm } from "./join-form";

export const metadata: Metadata = {
  title: `Join as a tour operator · ${siteConfig.name}`,
  description: "Apply for your own booking page with online card and PromptPay payments. Free to start.",
};
export const dynamic = "force-dynamic"; // each visit gets a fresh bot-check token

export default function JoinPage() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" className="font-display text-xl">{siteConfig.name}</Link>
          <nav className="flex items-center gap-1">
            <Link href="/pricing" className="btn btn-ghost btn-sm">Pricing</Link>
            <Link href="/login" className="btn btn-ghost btn-sm">Operator login</Link>
          </nav>
        </div>
      </header>
      <div className="container-page grid max-w-5xl gap-10 py-12 md:grid-cols-[1fr_1.6fr]">
        <aside className="space-y-4">
          <p className="eyebrow">For tour operators in Thailand</p>
          <h1 className="text-4xl">Get your booking page</h1>
          <p className="text-ink-700">Apply in 3 minutes. We check your licence, set up your page with you, and you can start taking bookings and payments from tourists.</p>
          <ol className="space-y-2 text-sm text-ink-700">
            <li><strong className="text-ink-950">1.</strong> Send this form with your licence.</li>
            <li><strong className="text-ink-950">2.</strong> We review it within 2 working days.</li>
            <li><strong className="text-ink-950">3.</strong> You get an email to set your password and add your tours.</li>
          </ol>
          <p className="text-sm text-ink-500">Free to start: no monthly fee, {PLANS.starter.rate}% only on paid bookings. <Link href="/pricing" className="underline">See pricing</Link></p>
        </aside>
        <JoinForm token={issueFormToken()} />
      </div>
    </div>
  );
}
