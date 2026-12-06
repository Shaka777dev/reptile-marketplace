import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[70vh] flex-col items-center justify-center text-center">
      <p className="eyebrow mb-3">404</p>
      <h1 className="mb-3 text-4xl">Page not found</h1>
      <p className="mb-8 text-ink-500">This tour or page may have moved.</p>
      <Link href="/" className="btn btn-primary">Go home</Link>
    </div>
  );
}
