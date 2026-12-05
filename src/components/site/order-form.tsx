"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createOrderAction } from "@/app/actions/public";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";

export function OrderForm({ animalId, summary }: { animalId: string; summary: string }) {
  const [state, action] = useActionState(createOrderAction, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="animal_id" value={animalId} />
      <input type="hidden" name="summary" value={summary} />
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input className="input" id="name" name="name" required autoComplete="name" maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="phone">Phone number</label>
        <input className="input" id="phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="08x-xxx-xxxx" />
        <p className="hint">The breeder will contact you on this number about collection or delivery.</p>
      </div>
      <div>
        <label className="label" htmlFor="email">Email <span className="text-bone-500">(optional)</span></label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" />
        <p className="hint">Add it to receive a copy of your order link.</p>
      </div>
      <div>
        <label className="label" htmlFor="notes">Notes for the breeder <span className="text-bone-500">(optional)</span></label>
        <textarea className="input min-h-24" id="notes" name="notes" maxLength={2000} placeholder="Collection or delivery preferences, questions…" />
      </div>
      <label className="flex items-start gap-3 text-sm text-bone-300">
        <input type="checkbox" name="accept_terms" className="checkbox mt-0.5" required />
        <span>
          I have read the <Link href="/legal/terms" target="_blank" className="text-forest-300 hover:underline">terms</Link> and{" "}
          <Link href="/legal/animal-welfare" target="_blank" className="text-forest-300 hover:underline">animal welfare policy</Link>, and I&apos;m
          prepared to care for this animal.
        </span>
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3 text-base" pendingText="Reserving…">
        Continue to payment
      </SubmitButton>
    </form>
  );
}
