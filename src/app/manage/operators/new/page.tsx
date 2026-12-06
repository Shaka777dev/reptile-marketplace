import Link from "next/link";
import { createOperatorAction } from "@/app/actions/manage";
import { OperatorProfileFields } from "@/components/manage/operator-profile-fields";
import { PageHeader } from "@/components/manage/ui";
import { ActionForm } from "@/components/ui/action-form";
import { requireAdmin } from "@/lib/auth";

export default async function NewOperatorPage() {
  await requireAdmin();
  return (
    <div className="max-w-4xl">
      <Link href="/manage/operators" className="text-sm text-ink-500 hover:text-ink-950">← Operators</Link>
      <PageHeader title="Add operator" description="Starts as Pending. Activate once their licence and insurance are checked." />
      <div className="card p-6">
        <ActionForm action={createOperatorAction} submitLabel="Create operator">
          <div>
            <label className="label" htmlFor="slug">Booking page address</label>
            <div className="flex items-center gap-1 text-sm text-ink-500">yoursite.com/<input className="input" id="slug" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="andaman-blue" /></div>
          </div>
          <OperatorProfileFields />
        </ActionForm>
      </div>
    </div>
  );
}
