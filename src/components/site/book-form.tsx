"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createBookingAction } from "@/app/actions/public";
import { FormMessage } from "@/components/ui/form-message";
import { IconCard, IconLock } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";

export function BookForm(props: {
  tourId: string; date: string; adults: number; children: number; card: boolean; promptpay: boolean; total: string;
}) {
  const [state, action] = useActionState(createBookingAction, null);
  const { formRef, onSubmit } = useKeepFormValues(state);
  const [method, setMethod] = useState<"card" | "promptpay">(props.card ? "card" : "promptpay");
  return (
    <form ref={formRef} onSubmit={onSubmit} action={action} className="space-y-8">
      <input type="hidden" name="tour_id" value={props.tourId} />
      <input type="hidden" name="date" value={props.date} />
      <input type="hidden" name="adults" value={props.adults} />
      <input type="hidden" name="children" value={props.children} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="name">Full name</label>
          <input className="input" id="name" name="name" required autoComplete="name" maxLength={120} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
          <p className="hint">Your confirmation is sent here.</p>
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone / WhatsApp <span className="font-normal text-ink-500">(optional)</span></label>
          <input className="input" id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+44 7700 900123" />
        </div>
        <div>
          <label className="label" htmlFor="country">Country <span className="font-normal text-ink-500">(optional)</span></label>
          <input className="input" id="country" name="country" autoComplete="country-name" />
        </div>
        <div>
          <label className="label" htmlFor="pickup">Hotel / pickup location <span className="font-normal text-ink-500">(optional)</span></label>
          <input className="input" id="pickup" name="pickup" placeholder="Hotel name and area" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Anything the operator should know? <span className="font-normal text-ink-500">(optional)</span></label>
          <textarea className="input min-h-24" id="notes" name="notes" maxLength={2000} placeholder="Dietary needs, experience level, ages of children…" />
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-3 text-xl font-semibold text-ink-950">How would you like to pay?</legend>
        {props.card && (
          <label className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 ${method === "card" ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-ink-300 hover:border-ink-500"}`}>
            <input type="radio" name="method" value="card" checked={method === "card"} onChange={() => setMethod("card")} className="mt-1" style={{ accentColor: "var(--brand)" }} />
            <span>
              <span className="flex items-center gap-2 font-medium text-ink-950"><IconCard className="size-4" /> Card, Apple Pay or Google Pay</span>
              <span className="mt-1 block text-[15px] text-ink-700">Visa, Mastercard, Amex and more. Pay in your own currency. Instant confirmation.</span>
            </span>
          </label>
        )}
        {props.promptpay && (
          <label className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 ${method === "promptpay" ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-ink-300 hover:border-ink-500"}`}>
            <input type="radio" name="method" value="promptpay" checked={method === "promptpay"} onChange={() => setMethod("promptpay")} className="mt-1" style={{ accentColor: "var(--brand)" }} />
            <span>
              <span className="font-medium text-ink-950">PromptPay QR (Thai bank apps)</span>
              <span className="mt-1 block text-[15px] text-ink-700">Scan with a Thai banking app. Confirmed once the operator sees your payment.</span>
            </span>
          </label>
        )}
      </fieldset>

      <label className="flex items-start gap-3 text-[15px] text-ink-700">
        <input type="checkbox" name="accept_terms" className="checkbox mt-0.5" required />
        <span>I agree to the operator&apos;s cancellation policy and the <Link href="/legal/booking-terms" target="_blank" className="link">booking terms</Link>.</span>
      </label>

      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3.5 text-base" pendingText={method === "card" ? "Opening secure payment…" : "Reserving…"}>
        {method === "card" ? `Pay ${props.total}` : "Reserve and get QR code"}
      </SubmitButton>
      <p className="flex items-start gap-2 text-[15px] text-ink-500"><IconLock className="mt-1 size-4 shrink-0" />
        {props.card
          ? "Card payments are processed securely by Stripe. We never see your card details."
          : "You pay the operator directly by PromptPay. Your booking is confirmed once they see your payment."}
      </p>
    </form>
  );
}
