import type { Metadata } from "next";
import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";
import { ResetForm } from "./reset-form";
import { getTranslator } from "@/lib/lang";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default async function ForgotPasswordPage() {
    const { lang, tr } = await getTranslator();
    return <CardShell name={siteConfig.name} lang={lang} activity="trek">
    <h1 className="mb-6 text-4xl">{tr("Reset your password")}</h1>
    <ResetForm lang={lang} />
  </CardShell>;
}
