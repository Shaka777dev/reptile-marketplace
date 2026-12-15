"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { confirmPasswordResetAction, requestPasswordResetAction, type ResetState } from "@/app/actions/auth";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";

export function ResetForm() {
  const [requestState, requestAction] = useActionState(requestPasswordResetAction, null as ResetState);
  const [confirmState, confirmAction] = useActionState(confirmPasswordResetAction, null as ResetState);
  const [restart, setRestart] = useState(0);
  const keepRequest = useKeepFormValues(requestState);
  const keepConfirm = useKeepFormValues(confirmState);

  const email = confirmState?.email ?? requestState?.email;
  const onCodeStep = restart === 0 && (requestState?.step === "code" || confirmState?.step === "code") && !!email;

  if (!onCodeStep) {
    return (
      <form ref={keepRequest.formRef} onSubmit={keepRequest.onSubmit} action={(fd) => { setRestart(0); return requestAction(fd); }} className="space-y-4">
        <p className="text-sm text-ink-500">Enter your account email. We&apos;ll email you a link and a code to reset your password.</p>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" defaultValue={email ?? ""} required />
        </div>
        {!onCodeStep && requestState && !requestState.ok && <FormMessage state={requestState} />}
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Sending…">Send code</SubmitButton>
        <p className="text-center text-sm"><Link href="/login" className="text-ink-500 hover:text-ink-950">Back to sign in</Link></p>
      </form>
    );
  }

  const shown = confirmState ?? requestState;
  return (
    <form ref={keepConfirm.formRef} onSubmit={keepConfirm.onSubmit} action={confirmAction} className="space-y-4">
      <input type="hidden" name="email" value={email} />
      <FormMessage state={shown} />
      <div>
        <label className="label" htmlFor="code">Code from the email</label>
        <input className="input tracking-[0.3em]" id="code" name="code" inputMode="numeric" autoComplete="one-time-code"
          pattern="[0-9 ]{6,12}" maxLength={12} placeholder="123456" required />
      </div>
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input className="input" id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
        <p className="mt-1 text-xs text-ink-500">At least 10 characters, with a letter and a number.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Repeat new password</label>
        <input className="input" id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required />
      </div>
      <SubmitButton className="btn btn-primary w-full py-3" pendingText="Checking…">Reset password</SubmitButton>
      <p className="text-center text-sm">
        <button type="button" onClick={() => setRestart((n) => n + 1)} className="text-ink-500 hover:text-ink-950">
          Didn&apos;t get it? Send a new code
        </button>
      </p>
    </form>
  );
}
