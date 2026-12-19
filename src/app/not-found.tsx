import Link from "next/link";
import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";

export default function NotFound() {
    return <CardShell name={siteConfig.name} activity="trek" bare>
    <h1 className="mb-3 text-4xl">This trail ends here</h1>
    <p className="mb-6 text-ink-700">We couldn't find that page. The tour may have moved, or the link may have a typo.</p>
    <Link href="/" className="btn btn-primary px-6 py-3 text-base">Go to the homepage</Link>
  </CardShell>;
}
