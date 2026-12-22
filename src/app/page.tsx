import Link from "next/link";
import { HomePage } from "@/components/home/home-page";
import { brandStyle } from "@/components/site/brand";
import { OperatorLogo } from "@/components/site/operator-logo";
import { PLANS } from "@/config/pricing";
import { siteConfig, whatsappLink } from "@/config/site";
import { getFeaturedOperators } from "@/lib/queries";

export const revalidate = 300; // cached; refreshed every 5 min and whenever an operator changes

export default async function Home() {
  const operators = await getFeaturedOperators();
  return (
    <HomePage name={siteConfig.name} wa={whatsappLink("Hi, I run tours in Thailand and I'm interested in your booking system.")}
      starter={PLANS.starter} pro={PLANS.pro} year={new Date().getFullYear()}
      operators={operators.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {operators.map((o) => (
            <Link key={o.id} href={`/${o.slug}`} style={brandStyle(o.brand_color)} className="card flex items-center gap-4 p-5 transition-colors duration-200 hover:border-ink-500">
              <OperatorLogo operator={o} size={48} />
              <div><p className="truncate font-medium">{o.name}</p><p className="truncate text-sm text-ink-500">{o.location}</p></div>
            </Link>
          ))}
        </div>
      ) : undefined} />
  );
}
