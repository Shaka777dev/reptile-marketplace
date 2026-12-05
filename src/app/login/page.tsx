import type { Metadata } from "next";
import { Logo } from "@/components/site/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reset?: string }> }) {
  const { next, error, reset } = await searchParams;
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center"><Logo /></div>
        <div className="card p-6 sm:p-8">
          <h1 className="mb-1 text-2xl">Sign in</h1>
          <p className="mb-6 text-sm text-bone-500">For administrators and registered breeders.</p>
          {error === "forbidden" && <p className="mb-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">Your account doesn&apos;t have access to that area.</p>}
          {reset && <p className="mb-4 rounded-xl bg-forest-900/40 p-3 text-sm text-forest-300">Password set. Please sign in.</p>}
          <LoginForm next={next} />
        </div>
      </div>
    </div>
  );
}
