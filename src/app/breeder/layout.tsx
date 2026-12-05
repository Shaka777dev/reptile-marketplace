import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/site/logo";
import { requireBreeder } from "@/lib/auth";

export const metadata: Metadata = { title: "Breeder dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function BreederLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireBreeder();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-bone-100/8 bg-ink-950/70">
        <div className="container-page flex h-16 items-center justify-between">
          <Logo />
          <div className="flex items-center gap-4 text-sm text-bone-500">
            <span className="hidden sm:inline">{user.email}</span>
            <Link href="/" className="hover:text-bone-100">View site</Link>
            <form action="/auth/signout" method="post"><button className="hover:text-bone-100">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="container-page py-8">{children}</main>
    </div>
  );
}
