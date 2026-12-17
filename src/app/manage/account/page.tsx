import { changePasswordAction } from "@/app/actions/auth";
import { ActionForm } from "@/components/ui/action-form";
import { requireManager } from "@/lib/auth";
import { getTranslator } from "@/lib/lang";

export default async function AccountPage() {
  const m = await requireManager();
  const { tr } = await getTranslator();
  return (
    <div className="max-w-md space-y-6">
      <div>
        <h1 className="text-3xl">{tr("My account")}</h1>
        <p className="mt-1 text-sm text-ink-500">{tr("Signed in as {email}", { email: m.email ?? "" })}</p>
      </div>
      <section className="card p-6">
        <h2 className="mb-4 text-lg">{tr("Change password")}</h2>
        <ActionForm action={changePasswordAction} submitLabel={tr("Change password")} pendingText={tr("Saving…")} submitClassName="btn btn-primary w-full">
          <div>
            <label className="label" htmlFor="current">{tr("Current password")}</label>
            <input className="input" id="current" name="current" type="password" autoComplete="current-password" required />
          </div>
          <div>
            <label className="label" htmlFor="password">{tr("New password")}</label>
            <input className="input" id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
            <p className="mt-1 text-xs text-ink-500">{tr("At least 10 characters, with a letter and a number.")}</p>
          </div>
          <div>
            <label className="label" htmlFor="confirm">{tr("Repeat new password")}</label>
            <input className="input" id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required />
          </div>
        </ActionForm>
        <p className="mt-4 text-xs text-ink-500">{tr("Forgot your current password? Sign out and use “Forgot password?” on the sign-in page.")}</p>
      </section>
    </div>
  );
}
