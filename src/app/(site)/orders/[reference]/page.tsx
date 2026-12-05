import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { PaymentReportForm } from "@/components/site/payment-report-form";
import { OrderStatusBadge } from "@/components/ui/badge";
import { IconWhatsApp } from "@/components/ui/icons";
import { whatsappLink } from "@/config/site";
import { formatDateTime, formatTHB } from "@/lib/format";
import { buildPromptPayPayload, maskPromptPayId } from "@/lib/promptpay";
import { createClient } from "@/lib/supabase/server";
import type { CustomerOrderView } from "@/lib/types";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ t?: string; new?: string }>;
};

export default async function CustomerOrderPage({ params, searchParams }: Props) {
  const { reference } = await params;
  const { t: token = "", new: isNew } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_order_for_customer", { p_reference: reference, p_token: token });
  const order = data as CustomerOrderView | null;

  if (!order) {
    return (
      <div className="container-page max-w-xl py-20 text-center">
        <h1 className="mb-3 text-3xl">Order not found</h1>
        <p className="mb-6 text-bone-300">
          Please open the private link you received when you placed your order. If you&apos;ve lost it, contact us with your
          order reference.
        </p>
        <Link href="/contact" className="btn btn-primary">Contact us</Link>
      </div>
    );
  }

  const pd = order.payment_details;
  let qrSvg: string | null = null;
  if (pd) {
    try {
      const payload = buildPromptPayPayload(pd.promptpay_id_type, pd.promptpay_id, Number(order.total_thb));
      qrSvg = await QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0e100e", light: "#ffffff" } });
    } catch {
      qrSvg = null;
    }
  }

  const wa = whatsappLink(`Hi, about my order ${order.reference}.`, order.breeder.whatsapp ?? undefined);
  const awaiting = order.status === "awaiting_payment";
  const reported = order.status === "payment_reported";

  return (
    <div className="container-page max-w-5xl py-12">
      {isNew && (
        <div className="reveal mb-8 rounded-2xl border border-forest-500/40 bg-forest-900/40 p-5">
          <p className="font-semibold text-forest-300">Order received — reference {order.reference}</p>
          <p className="mt-1 text-sm text-bone-300">
            <strong>Bookmark this page</strong> or screenshot it. This private link is how you check your order status.
          </p>
        </div>
      )}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="font-mono text-3xl sm:text-4xl">{order.reference}</h1>
          <p className="mt-1 text-sm text-bone-500">Placed {formatDateTime(order.created_at)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <section className="space-y-6">
          <div className="card p-6">
            <h2 className="mb-4 font-sans text-base font-semibold">Summary</h2>
            <ul className="divide-y divide-bone-100/6 text-sm">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex justify-between gap-4 py-3">
                  <span className="text-bone-300">
                    {i.description}
                    {i.animal_reference && (
                      <Link href={`/animals/${i.animal_reference}`} className="ml-2 text-xs text-forest-300 hover:underline">view</Link>
                    )}
                  </span>
                  <span>{formatTHB(i.price_thb)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-bone-100/10 pt-4 text-lg">
              <span>Amount payable</span>
              <span className="font-display text-2xl">{formatTHB(order.total_thb)}</span>
            </div>
            <p className="mt-4 text-sm text-bone-500">
              Breeder: <Link href={`/breeders/${order.breeder.slug}`} className="text-bone-100 hover:underline">{order.breeder.display_name}</Link>
            </p>
          </div>

          <div className="card p-6 text-sm leading-relaxed text-bone-300">
            <h2 className="mb-3 font-sans text-base font-semibold text-bone-100">What happens next</h2>
            {order.status === "new_enquiry" && <p>The breeder will contact you shortly by phone to confirm details and payment.</p>}
            {awaiting && (
              <p>
                Pay the exact amount using the PromptPay QR code, then tap <strong>I have paid</strong>. We hold the animal for you
                {order.hold_expires_at ? <> until <strong>{formatDateTime(order.hold_expires_at)}</strong></> : null}.
              </p>
            )}
            {reported && <p>Thanks — your payment report has been received. The breeder or our team will verify receipt and update this page. This usually takes a few hours.</p>}
            {order.status === "payment_confirmed" && <p>Payment verified. The breeder will contact you to arrange collection or delivery.</p>}
            {order.status === "completed" && <p>This order is complete. Enjoy your new animal!</p>}
            {order.status === "cancelled" && <p>This order was cancelled. If you think this is a mistake, please contact us.</p>}
            {order.status === "refunded" && <p>This order was refunded.</p>}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary mt-4">
                <IconWhatsApp className="size-4" /> Message the breeder
              </a>
            )}
          </div>
        </section>

        {(awaiting || reported) && pd && (
          <section className="card space-y-6 p-6">
            <div>
              <h2 className="mb-1 font-sans text-base font-semibold">Pay by PromptPay</h2>
              <p className="text-sm text-bone-500">Scan with any Thai banking app. You pay the breeder directly.</p>
            </div>
            {qrSvg ? (
              <div className="mx-auto w-full max-w-[280px] rounded-2xl bg-white p-4">
                <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <p className="mt-2 text-center text-sm font-semibold text-ink-950">{formatTHB(order.total_thb)}</p>
              </div>
            ) : (
              <p className="rounded-xl bg-danger/10 p-4 text-sm text-danger">QR code unavailable — please contact the breeder for payment details.</p>
            )}
            <dl className="space-y-2 text-sm">
              {pd.account_name && <div className="flex justify-between gap-4"><dt className="text-bone-500">Account name</dt><dd>{pd.account_name}</dd></div>}
              <div className="flex justify-between gap-4"><dt className="text-bone-500">PromptPay</dt><dd className="font-mono">{maskPromptPayId(pd.promptpay_id_type, pd.promptpay_id)}</dd></div>
              {pd.bank_name && <div className="flex justify-between gap-4"><dt className="text-bone-500">Bank</dt><dd>{pd.bank_name}</dd></div>}
              <div className="flex justify-between gap-4"><dt className="text-bone-500">Reference</dt><dd className="font-mono">{order.reference}</dd></div>
            </dl>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-bone-300">
              <li>Open your banking app and scan the QR code.</li>
              <li>Check that the name and amount ({formatTHB(order.total_thb)}) are correct.</li>
              <li>Complete the payment and keep your slip.</li>
              <li>Tap <strong>I have paid</strong> below.</li>
            </ol>
            {awaiting ? (
              <div className="border-t border-bone-100/10 pt-6">
                <PaymentReportForm reference={order.reference} token={token} />
              </div>
            ) : (
              <p className="rounded-xl bg-forest-900/40 p-4 text-sm text-forest-300">
                Payment reported {order.latest_payment ? formatDateTime(order.latest_payment.reported_at) : ""} — awaiting verification.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
