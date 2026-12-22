"use client";
import { useActionState } from "react";
import { reportPromptPayAction } from "@/app/actions/public";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";

export function PaymentReportForm({ reference, token }: { reference: string; token: string }) {
  const [state, action] = useActionState(reportPromptPayAction, null);
  const { formRef, onSubmit } = useKeepFormValues(state, { keepOnSuccess: false });
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form ref={formRef} onSubmit={onSubmit} action={action} className="space-y-5">
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="label" htmlFor="customer_reference">Transfer reference <span className="text-ink-500">(optional)</span></label>
        <input className="input" id="customer_reference" name="customer_reference" maxLength={120} placeholder="From your banking app slip" />
      </div>
      <div>
        <label className="label" htmlFor="evidence">Payment slip screenshot <span className="text-ink-500">(optional)</span></label>
        <input className="input file:mr-3 file:rounded file:border-0 file:bg-ink-100 file:px-3 file:py-1.5 file:text-sm" id="evidence" name="evidence" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
        <p className="hint">Helps the operator find your payment. It doesn&apos;t confirm payment by itself.</p>
      </div>
      <div>
        <label className="label" htmlFor="note">Note <span className="text-ink-500">(optional)</span></label>
        <textarea className="input min-h-24" id="note" name="note" maxLength={1000} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3.5 text-base" pendingText="Sending…">I have paid</SubmitButton>
    </form>
  );
}
