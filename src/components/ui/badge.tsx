import type { BookingStatus, TourStatus } from "@/lib/types";
import { bookingStatusLabel, tourStatusLabel } from "@/lib/format";
import { t, type Lang } from "@/lib/i18n";

const tones = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  grey: "bg-ink-100 text-ink-700 ring-ink-300/60",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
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
