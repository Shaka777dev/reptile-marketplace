import Link from "next/link";
import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";

export default function NotFound() {
    return <CardShell name={siteConfig.name} activity="trek" bare>
    <h1 className="mb-4 text-4xl">Page not found</h1>
    <p className="mb-8 text-lg text-ink-700">The tour may have moved, or the link may have a typo.</p>
    <Link href="/" className="btn btn-primary px-6 text-base">Go to the homepage</Link>
  </CardShell>;
}
