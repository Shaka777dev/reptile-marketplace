import { CardShell } from "@/components/site/chrome";
import { siteConfig } from "@/config/site";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { setPasswordAction } from "@/app/actions/auth";
import { getSession } from "@/lib/auth";

export default async function SetPasswordPage() {
    const { user } = await getSession();
    if (!user)
        redirect("/login?error=link");
    return <CardShell name={siteConfig.name} activity="market" switcher={false} bare>
    <h1 className="mb-1 text-4xl">Set your password</h1>
    <p className="mb-6 text-sm text-ink-500">{user.email}</p>
    <ActionForm action={setPasswordAction} submitLabel="Save password" submitClassName="btn btn-primary w-full">
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input className="input" id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
        <p className="mt-1 text-xs text-ink-500">At least 10 characters, with a letter and a number.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Repeat new password</label>
        <input className="input" id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required />
      </div>
    </ActionForm>
  </CardShell>;
}
