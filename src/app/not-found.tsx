import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="eyebrow mb-3">404</p>
      <h1 className="mb-3 text-4xl">This page has slithered off</h1>
      <p className="mb-8 text-bone-300">The listing may have been sold or removed.</p>
      <Link href="/marketplace" className="btn btn-primary">Browse available reptiles</Link>
    </div>
  );
}
