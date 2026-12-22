"use client";
import { useActionState } from "react";
import Link from "next/link";
import { signInAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";
import { translator, type Lang } from "@/lib/i18n";

export function LoginForm({ next, lang = "en", door }: { next?: string; lang?: Lang; door?: string }) {
  const tr = translator(lang);
  const [state, action] = useActionState(signInAction, null);
  const { formRef, onSubmit } = useKeepFormValues(state);
  return (
    <form ref={formRef} onSubmit={onSubmit} action={action} className="space-y-5">
      <input type="hidden" name="next" value={next ?? ""} />
      {door && <input type="hidden" name="door" value={door} />}
      <div>
        <label className="label" htmlFor="email">{tr("Email")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="password">{tr("Password")}</label>
          <Link href="/forgot-password" className="text-[15px] text-ink-700 underline underline-offset-[3px] hover:text-ink-950">{tr("Forgot password?")}</Link>
        </div>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3" pendingText={tr("Signing in…")}>{tr("Sign in")}</SubmitButton>
    </form>
  );
}
