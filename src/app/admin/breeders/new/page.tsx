import Link from "next/link";
import { BreederForm } from "@/components/admin/breeder-form";
import { PageHeader } from "@/components/admin/stat";

export default function NewBreederPage() {
  return (
    <div className="max-w-4xl">
      <Link href="/admin/breeders" className="text-sm text-bone-500 hover:text-bone-100">← Breeders</Link>
      <PageHeader title="Register breeder" description="Payment details and commission are set on the next screen." />
      <div className="card p-6"><BreederForm /></div>
    </div>
  );
}
