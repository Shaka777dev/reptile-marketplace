import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoginForm } from "@/app/login/login-form";
import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";
import { isAdminDoor } from "@/lib/admin-door";

export const metadata: Metadata = { title: siteConfig.name, robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** Private sign-in for the administrator. A wrong address looks like any other missing page. */
export default async function AdminDoor({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isAdminDoor(key)) notFound();
  return (
    <CardShell name={siteConfig.name} activity="temple" bare>
      <h1 className="mb-8 text-4xl">Sign in</h1>
      <LoginForm door={key} />
    </CardShell>
  );
}
