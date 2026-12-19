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
    <CardShell name={siteConfig.name} lang={lang} activity="dive">
      <h1 className="mb-1 text-4xl">{tr("Sign in")}</h1>
      <p className="mb-6 text-sm text-ink-500">{tr("For tour operators with a booking page.")}</p>
      {error === "forbidden" && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{tr("Your account doesn't have access to that area.")}</p>}
      {error === "link" && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{tr("That link has expired or was already used. Use “Forgot password?” to get a new code.")}</p>}
      {reset && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{tr("Password updated. Please sign in with your new password.")}</p>}
      <LoginForm next={next} lang={lang} />
      <p className="mt-6 border-t border-ink-100 pt-5 text-sm">{tr("New here?")} <Link href="/join" className="font-semibold underline">{tr("Get your booking page")}</Link></p>
    </CardShell>
  );
}
