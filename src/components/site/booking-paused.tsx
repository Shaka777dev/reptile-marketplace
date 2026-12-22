import { IconChat } from "@/components/ui/icons";

/** Shown instead of the booking calendar while an operator's online booking is paused. */
export function BookingPaused({ operatorName, lineUrl, email }: { operatorName: string; lineUrl: string | null; email: string | null }) {
  return (
    <div className="note p-6">
      <h3 className="text-lg">Online booking is temporarily unavailable</h3>
      <p className="mt-2 text-ink-700">Please contact {operatorName} directly to book this tour.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {lineUrl && <a href={lineUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><IconChat className="size-4" /> LINE</a>}
        {email && <a href={`mailto:${email}`} className="btn btn-secondary btn-sm">Email</a>}
      </div>
    </div>
  );
}
