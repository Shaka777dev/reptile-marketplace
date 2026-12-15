import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reset?: string }> }) {
  const { next, error, reset } = await searchParams;
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center"><Link href="/" className="font-display text-2xl">{siteConfig.name}</Link></div>
        <div className="card p-6 sm:p-8">
          <h1 className="mb-1 text-2xl">Sign in</h1>
          <p className="mb-6 text-sm text-ink-500">For tour operators and administrators.</p>
          {error === "forbidden" && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Your account doesn&apos;t have access to that area.</p>}
          {error === "link" && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">That link has expired or was already used. Use “Forgot password?” to get a new code.</p>}
          {reset && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Password updated. Please sign in with your new password.</p>}
          <LoginForm next={next} />
        </div>
      </div>
    </div>
  );
}
