import "server-only";
import QRCode from "qrcode";
import { buildPromptPayPayload, maskPromptPayId } from "./promptpay";
import type { PromptPayIdType } from "./types";

/**
 * Where operators pay BeyondStride's monthly invoices. Set in Vercel:
 *   PLATFORM_PROMPTPAY_TYPE  phone | national_id | tax_id | ewallet
 *   PLATFORM_PROMPTPAY_ID    the PromptPay number
 *   PLATFORM_PAYEE_NAME      account name shown to operators
 */
export function platformPayee() {
  const type = process.env.PLATFORM_PROMPTPAY_TYPE as PromptPayIdType | undefined;
  const id = process.env.PLATFORM_PROMPTPAY_ID;
  const name = process.env.PLATFORM_PAYEE_NAME || "BeyondStride Booking";
  if (!type || !id) return null;
  try {
    buildPromptPayPayload(type, id); // validates the number
  } catch {
    return null;
  }
  return { type, id, name, masked: maskPromptPayId(type, id) };
}

/** PromptPay QR (SVG markup) for paying an invoice amount, or null if not configured. */
export async function platformPaymentQr(amountThb: number) {
  const payee = platformPayee();
  if (!payee) return null;
  const svg = await QRCode.toString(buildPromptPayPayload(payee.type, payee.id, amountThb), { type: "svg", margin: 1 });
  return { svg, payee };
}
