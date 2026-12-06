import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { legalPages } from "@/content/legal";

type Params = Promise<{ slug: string }>;
export function generateStaticParams() { return Object.keys(legalPages).map((slug) => ({ slug })); }
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: legalPages[(await params).slug]?.title ?? "Not found" };
}

export default async function LegalPage({ params }: { params: Params }) {
  const page = legalPages[(await params).slug];
  if (!page) notFound();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white"><div className="container-page flex h-16 items-center"><Link href="/" className="font-display text-xl">{siteConfig.name}</Link></div></header>
      <article className="container-page py-12">
        <h1 className="mb-2 text-4xl">{page.title}</h1>
        <p className="mb-10 text-sm text-ink-500">Last updated {page.updated}</p>
        <div className="prose-legal">{page.body}</div>
      </article>
    </div>
  );
}
