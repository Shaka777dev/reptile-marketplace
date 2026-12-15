import { IconWhatsApp } from "@/components/ui/icons";

/** Shown instead of the booking calendar while an operator's online booking is paused. */
export function BookingPaused({ operatorName, whatsappUrl, email }: { operatorName: string; whatsappUrl: string | null; email: string | null }) {
  return (
    <div className="card p-6 text-center">
      <h3 className="text-lg">Online booking is temporarily unavailable</h3>
      <p className="mt-2 text-sm text-ink-500">Please contact {operatorName} directly to book this tour.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><IconWhatsApp className="size-4 text-emerald-600" /> WhatsApp</a>}
        {email && <a href={`mailto:${email}`} className="btn btn-secondary btn-sm">Email</a>}
      </div>
    </div>
  );
}
