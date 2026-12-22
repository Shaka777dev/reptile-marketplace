import type { BookingStatus, TourStatus } from "@/lib/types";
import { bookingStatusLabel, tourStatusLabel } from "@/lib/format";
import { t, type Lang } from "@/lib/i18n";

const tones = {
  green: "bg-paid-soft text-paid",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-800",
  blue: "bg-cobalt-soft text-cobalt-deep",
  grey: "bg-ink-100 text-ink-700",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-sm font-medium ${tones[tone]}`}>{children}</span>;
}

const bookingTone: Record<BookingStatus, Tone> = {
  pending_payment: "amber", payment_reported: "blue", confirmed: "green", completed: "green",
  cancelled: "grey", refunded: "red", expired: "grey",
};
export function BookingStatusBadge({ status, lang = "en" }: { status: BookingStatus; lang?: Lang }) {
  return <Badge tone={bookingTone[status]}>{t(lang, bookingStatusLabel[status])}</Badge>;
}

const tourTone: Record<TourStatus, Tone> = { draft: "amber", active: "green", archived: "grey" };
export function TourStatusBadge({ status, lang = "en" }: { status: TourStatus; lang?: Lang }) {
  return <Badge tone={tourTone[status]}>{t(lang, tourStatusLabel[status])}</Badge>;
}

const invoiceTone: Record<"open" | "payment_reported" | "paid" | "void", Tone> = {
  open: "amber", payment_reported: "blue", paid: "green", void: "grey",
};
const invoiceLabel = { open: "Awaiting payment", payment_reported: "Payment reported", paid: "Paid", void: "Cancelled" } as const;
export function InvoiceStatusBadge({ status, overdue, lang = "en" }: { status: keyof typeof invoiceLabel; overdue?: boolean; lang?: Lang }) {
  if (status === "open" && overdue) return <Badge tone="red">{t(lang, "Overdue")}</Badge>;
  return <Badge tone={invoiceTone[status]}>{t(lang, invoiceLabel[status])}</Badge>;
}
