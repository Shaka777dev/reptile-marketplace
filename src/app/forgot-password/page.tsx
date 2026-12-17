import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ResetForm } from "./reset-form";
import { getTranslator } from "@/lib/lang";
import { LangSwitch } from "@/components/ui/lang-switch";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default async function ForgotPasswordPage() {
  const { lang, tr } = await getTranslator();
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center"><Link href="/" className="font-display text-2xl">{siteConfig.name}</Link><div className="mt-3"><LangSwitch lang={lang} /></div></div>
        <div className="card p-6 sm:p-8">
          <h1 className="mb-4 text-2xl">{tr("Reset your password")}</h1>
          <ResetForm lang={lang} />
        </div>
      </div>
    </div>
  );
}
