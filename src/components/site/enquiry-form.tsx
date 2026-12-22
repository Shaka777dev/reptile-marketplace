"use client";
import { useActionState } from "react";
import { submitEnquiryAction } from "@/app/actions/public";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";

const EN = { name: "Name", phone: "Phone", email: "Email", hint: "Phone or email, whichever you prefer.", message: "Message", send: "Send enquiry", sending: "Sending…" };

export function EnquiryForm({ operatorId, labels = EN }: { operatorId?: string; labels?: typeof EN }) {
  const [state, action] = useActionState(submitEnquiryAction, null);
  const { formRef, onSubmit } = useKeepFormValues(state, { keepOnSuccess: false });
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form ref={formRef} onSubmit={onSubmit} action={action} className="space-y-5">
      {/* Honeypot — hidden from people, filled by bots */}
      <input type="hidden" name="operator_id" value={operatorId ?? ""} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="e-name">{labels.name}</label>
          <input className="input" id="e-name" name="name" required autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="e-phone">{labels.phone}</label>
          <input className="input" id="e-phone" name="phone" type="tel" autoComplete="tel" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="e-email">{labels.email}</label>
        <input className="input" id="e-email" name="email" type="email" autoComplete="email" />
        <p className="hint">{labels.hint}</p>
      </div>
      <div>
        <label className="label" htmlFor="e-message">{labels.message}</label>
        <textarea className="input min-h-36" id="e-message" name="message" required maxLength={4000} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3.5 text-base" pendingText={labels.sending}>{labels.send}</SubmitButton>
    </form>
  );
}
