"use client";
import Link from "next/link";
import { useActionState } from "react";
import { submitApplicationAction } from "@/app/actions/join";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useKeepFormValues } from "@/components/ui/use-keep-form-values";
import { TrackEvent } from "@/components/site/analytics";
import { ACTIVITIES, PROVINCES } from "@/config/activities";
import { translator, type Lang } from "@/lib/i18n";

export function JoinForm({ token, lang = "en" }: { token: string; lang?: Lang }) {
  const tr = translator(lang);
  const [state, action] = useActionState(submitApplicationAction, null);
  const { formRef, onSubmit } = useKeepFormValues(state, { keepOnSuccess: false });
  if (state?.ok) {
    return (
      <div className="space-y-3 self-start">
        <TrackEvent event="Lead" params={{ content_name: "operator_application" }} />
        <h2 className="text-2xl">{tr("Application received")}</h2>
        <p className="text-ink-700">{state.message}</p>
        <p className="text-sm text-ink-500">{tr("Keep an eye on your email, including the spam folder.")}</p>
        <Link href="/" className="btn btn-secondary mt-2">{tr("Back to home")}</Link>
      </div>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} action={action} className="space-y-12" encType="multipart/form-data">
      <input type="hidden" name="form_token" value={token} />
      {/* Honeypot: hidden from people, bots fill it in */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="company_url">Company URL</label>
        <input id="company_url" name="company_url" tabIndex={-1} autoComplete="off" />
      </div>

      <fieldset className="space-y-5">
        <legend className="mb-5 text-2xl font-semibold text-ink-950">{tr("Your business")}</legend>
        <div>
          <label className="label" htmlFor="business_name">{tr("Business name")}</label>
          <input className="input" id="business_name" name="business_name" required maxLength={120} autoComplete="organization" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="location">{tr("Where do you operate?")}</label>
            <select className="input" id="location" name="location" defaultValue="">
              <option value="" disabled>{tr("Choose…")}</option>
              {PROVINCES.map((p) => <option key={p} value={p}>{tr(p)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="licence_number">{tr("TAT tour business licence number")}</label>
            <input className="input" id="licence_number" name="licence_number" required maxLength={80} placeholder={tr("e.g. 34/01234")} />
          </div>
        </div>
        <div>
          <p className="label">{tr("What do you offer?")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACTIVITIES.map(([k, label]) => (
              <label key={k} className="flex min-h-11 items-center gap-3 cursor-pointer rounded-md border border-ink-300 px-3 py-2 text-[15px] hover:border-ink-500 has-checked:border-cobalt has-checked:bg-cobalt-soft"><input type="checkbox" className="checkbox" name="activities" value={k} /> {tr(label)}</label>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="website">{tr("Website or Facebook page")} <span className="font-normal text-ink-500">{tr("(optional)")}</span></label>
            <input className="input" id="website" name="website" type="url" maxLength={200} placeholder="https://" />
          </div>
          <div>
            <label className="label" htmlFor="preferred_slug">{tr("Booking page name")} <span className="font-normal text-ink-500">{tr("(optional)")}</span></label>
            <input className="input" id="preferred_slug" name="preferred_slug" maxLength={60} placeholder="your-business" pattern="[A-Za-z0-9 -]*" />
            <p className="hint">{tr("Your page will be at")} beyondstride-booking.vercel.app/<em>your-business</em></p>
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-5 text-2xl font-semibold text-ink-950">{tr("Contact")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="contact_name">{tr("Your name")}</label>
            <input className="input" id="contact_name" name="contact_name" required maxLength={120} autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="email">{tr("Email")}</label>
            <input className="input" id="email" name="email" type="email" required maxLength={200} autoComplete="email" />
            <p className="hint">{tr("Your login link is sent here once you're approved.")}</p>
          </div>
          <div>
            <label className="label" htmlFor="phone">{tr("Phone / WhatsApp")}</label>
            <input className="input" id="phone" name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="+66 81 234 5678" />
          </div>
          <div>
            <label className="label" htmlFor="line_id">{tr("LINE ID")} <span className="font-normal text-ink-500">{tr("(optional)")}</span></label>
            <input className="input" id="line_id" name="line_id" maxLength={60} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-2 text-2xl font-semibold text-ink-950">{tr("Documents")}</legend>
        <p className="text-sm text-ink-500">{tr("We only work with licensed operators. Files are stored privately and only our team can see them. PDF, JPG or PNG, max 5 MB each.")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="licence_file">{tr("Tour business licence")}</label>
            <input className="input file:mr-3 file:rounded file:border-0 file:bg-ink-100 file:px-3 file:py-1.5 file:text-sm" id="licence_file" name="licence_file" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" />
          </div>
          <div>
            <label className="label" htmlFor="insurance_file">{tr("Insurance certificate")} <span className="font-normal text-ink-500">{tr("(if you have it)")}</span></label>
            <input className="input file:mr-3 file:rounded file:border-0 file:bg-ink-100 file:px-3 file:py-1.5 file:text-sm" id="insurance_file" name="insurance_file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" />
          </div>
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="message">{tr("Anything else?")} <span className="font-normal text-ink-500">{tr("(optional)")}</span></label>
        <textarea className="input min-h-24" id="message" name="message" maxLength={2000} placeholder={tr("Tell us about your tours, how many customers you get, how you take bookings today…")} />
      </div>

      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" className="checkbox mt-0.5" name="accept_terms" required />
        <span>{tr("I confirm the details are correct and I agree to the")} <Link href="/legal/operator-terms" target="_blank" className="link">{tr("operator terms")}</Link>.</span>
      </label>

      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full py-3.5 text-base" pendingText={tr("Sending…")}>{tr("Send application")}</SubmitButton>
    </form>
  );
}
