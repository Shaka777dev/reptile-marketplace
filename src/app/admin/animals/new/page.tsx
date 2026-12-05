import Link from "next/link";
import { AnimalForm } from "@/components/admin/animal-form";
import { PageHeader } from "@/components/admin/stat";
import { getAnimalFormOptions } from "../data";

export default async function NewAnimalPage() {
  const options = await getAnimalFormOptions();
  return (
    <div className="max-w-4xl">
      <Link href="/admin/animals" className="text-sm text-bone-500 hover:text-bone-100">← Animals</Link>
      <PageHeader title="Add animal" description="Save the details first, then add photos and documents." />
      {options.breeders.length === 0 ? (
        <p className="card p-6">Register a breeder first. <Link href="/admin/breeders/new" className="text-forest-300 underline">Add breeder</Link></p>
      ) : (
        <div className="card p-6"><AnimalForm options={options} /></div>
      )}
    </div>
  );
}
