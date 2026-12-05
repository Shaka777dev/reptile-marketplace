import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { legalPages } from "@/content/legal";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return Object.keys(legalPages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = legalPages[(await params).slug];
  return { title: page?.title ?? "Not found" };
}

export default async function LegalPage({ params }: { params: Params }) {
  const page = legalPages[(await params).slug];
  if (!page) notFound();
  return (
    <article className="container-page py-12 sm:py-16">
      <p className="eyebrow mb-3">Policies</p>
      <h1 className="mb-2 text-4xl">{page.title}</h1>
      <p className="mb-10 text-sm text-bone-500">Last updated {page.updated}</p>
      <div className="prose-legal">{page.body}</div>
    </article>
  );
}
