import type { AnimalStatus, OrderStatus } from "@/lib/types";
import { animalStatusLabel, orderStatusLabel } from "@/lib/format";

const tones = {
  green: "bg-forest-500/15 text-forest-300 ring-forest-400/30",
  amber: "bg-amber-glow/15 text-amber-glow ring-amber-glow/30",
  red: "bg-danger/15 text-danger ring-danger/30",
  grey: "bg-bone-100/8 text-bone-300 ring-bone-100/15",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}

const animalTone: Record<AnimalStatus, Tone> = {
  available: "green", reserved: "amber", sold: "red", unavailable: "grey", pending_approval: "amber",
};
export function AnimalStatusBadge({ status }: { status: AnimalStatus }) {
  return <Badge tone={animalTone[status]}>{animalStatusLabel[status]}</Badge>;
}

const orderTone: Record<OrderStatus, Tone> = {
  new_enquiry: "amber", awaiting_payment: "amber", payment_reported: "amber",
  payment_confirmed: "green", completed: "green", cancelled: "grey", refunded: "red",
};
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={orderTone[status]}>{orderStatusLabel[status]}</Badge>;
}
