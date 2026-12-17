import Link from "next/link";
import { TourForm } from "@/components/manage/tour-form";
import { PageHeader } from "@/components/manage/ui";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";
import { createClient } from "@/lib/supabase/server";

export default async function NewTourPage() {
  const m = await requireManager();
  const { lang, tr } = await getTranslator();
  const supabase = await createClient();
  const { data: operators } = await supabase.from("operators").select("id, name").order("name");
  return (
    <div className="max-w-4xl">
      <Link href="/manage/tours" className="text-sm text-ink-500 hover:text-ink-950">{tr("← Tours")}</Link>
      <PageHeader title={tr("Add tour")} description={tr("Save it first, then add photos.")} />
      {(operators ?? []).length === 0 ? <p className="card p-6">Add an operator first.</p> : (
        <div className="card p-6"><TourForm lang={lang} operators={operators ?? []} fixedOperatorId={m.isAdmin ? null : m.operatorId} /></div>
      )}
    </div>
  );
}
