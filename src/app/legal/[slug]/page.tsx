import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformFooter, PlatformHeader } from "@/components/site/platform-chrome";
import { siteConfig } from "@/config/site";
import { getTranslator } from "@/lib/lang";
import { legalPages } from "@/content/legal";

type Params = Promise<{ slug: string }>;
export function generateStaticParams() { return Object.keys(legalPages).map((slug) => ({ slug })); }
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: legalPages[(await params).slug]?.title ?? "Not found" };
}

export default async function LegalPage({ params }: { params: Params }) {
  const page = legalPages[(await params).slug];
  if (!page) notFound();
  const { lang } = await getTranslator();
  return (
    <div className="flex min-h-dvh flex-col">
      <PlatformHeader lang={lang} />
      <article className="container-page py-14">
        <Link href="/" className="mb-6 inline-block text-sm text-ink-500 hover:text-ink-950">← {siteConfig.name}</Link>
        <h1 className="mb-2 text-4xl">{page.title}</h1>
        <p className="mb-10 text-sm text-ink-500">Last updated {page.updated}</p>
        <div className="prose-legal">{page.body}</div>
      </article>
      <PlatformFooter lang={lang} />
    </div>
  );
}
