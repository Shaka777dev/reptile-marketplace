import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/site/chrome";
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
    <PageShell name={siteConfig.name} title={page.title} lead={`Last updated ${page.updated}`} activity="island" switcher={false}>
      <article className="mx-auto w-full max-w-[1320px] px-[max(5vw,16px)] pb-20 pt-6"><div className="prose-legal text-[17px]">{page.body}</div></article>
    </PageShell>
  );
}
