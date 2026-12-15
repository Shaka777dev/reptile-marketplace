"use client";
import { useActionState } from "react";
import type { ActionState } from "@/lib/types";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";

/** Generic form wrapper around a server action returning ActionState.
 *  Lets server components render the fields while the client shows feedback. */
export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  pendingText,
  className = "space-y-5",
  submitClassName,
  confirm,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submitLabel?: string;
  pendingText?: string;
  className?: string;
  submitClassName?: string;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const { formRef, onSubmit } = useKeepFormValues(state);
  return (
    <form ref={formRef} onSubmit={onSubmit} action={formAction} className={className}>
      {children}
      <FormMessage state={state} />
      <SubmitButton pendingText={pendingText} className={submitClassName} confirm={confirm}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
