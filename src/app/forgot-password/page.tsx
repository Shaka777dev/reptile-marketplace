import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center"><Link href="/" className="font-display text-2xl">{siteConfig.name}</Link></div>
        <div className="card p-6 sm:p-8">
          <h1 className="mb-4 text-2xl">Reset your password</h1>
          <ResetForm />
        </div>
      </div>
    </div>
  );
}
