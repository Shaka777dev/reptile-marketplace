import type { Metadata } from "next";
import Link from "next/link";
import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";
import { LoginForm } from "./login-form";
import { getTranslator } from "@/lib/lang";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reset?: string }> }) {
  const { next, error, reset } = await searchParams;
  const { lang, tr } = await getTranslator();
  return (
    <CardShell name={siteConfig.name} lang={lang} activity="boat">
      <h1 className="mb-2 text-4xl">{tr("Sign in")}</h1>
      <p className="mb-8 text-ink-700">{tr("For tour operators with a booking page.")}</p>
      {error === "forbidden" && <p className="note note-bad mb-5">{tr("Your account doesn't have access to that area.")}</p>}
      {error === "link" && <p className="note note-wait mb-5">{tr("That link has expired or was already used. Use “Forgot password?” to get a new code.")}</p>}
      {reset && <p className="note note-paid mb-5">{tr("Password updated. Please sign in with your new password.")}</p>}
      <LoginForm next={next} lang={lang} />
      <p className="mt-8 border-t border-ink-100 pt-6 text-ink-700">{tr("New here?")} <Link href="/join" className="link">{tr("Get your booking page")}</Link></p>
    </CardShell>
  );
}
