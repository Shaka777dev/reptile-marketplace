import type { PromptPayIdType } from "./types";

/**
 * PromptPay QR payload (EMVCo merchant-presented, Thai QR standard).
 * Pure function: no network, no dependency. Rendered to a QR image elsewhere.
 *
 * Tags: 00 format | 01 point-of-initiation (12 = dynamic, single use with amount)
 *       29 PromptPay merchant account | 53 currency 764 | 54 amount | 58 country TH | 63 CRC
 */
const PROMPTPAY_AID = "A000000677010111";

function tlv(tag: string, value: string) {
  return tag + value.length.toString().padStart(2, "0") + value;
}

export function crc16ccitt(input: string) {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizePromptPayId(type: PromptPayIdType, raw: string) {
  const digits = raw.replace(/\D/g, "");
  switch (type) {
    case "phone": {
      // 0812345678 or 66812345678 -> 0066812345678
      const local = digits.startsWith("66") ? digits.slice(2) : digits.replace(/^0/, "");
      if (!/^\d{8,9}$/.test(local)) throw new Error("Invalid Thai mobile number for PromptPay");
      return { tag: "01", value: ("66" + local).padStart(13, "0") };
    }
    case "national_id":
    case "tax_id":
      if (!/^\d{13}$/.test(digits)) throw new Error("PromptPay ID must be 13 digits");
      return { tag: "02", value: digits };
    case "ewallet":
      if (!/^\d{15}$/.test(digits)) throw new Error("e-Wallet ID must be 15 digits");
      return { tag: "03", value: digits };
  }
}

export function buildPromptPayPayload(type: PromptPayIdType, id: string, amountTHB?: number) {
  const target = normalizePromptPayId(type, id);
  const hasAmount = typeof amountTHB === "number" && amountTHB > 0;
  let payload =
    tlv("00", "01") +
    tlv("01", hasAmount ? "12" : "11") +
    tlv("29", tlv("00", PROMPTPAY_AID) + tlv(target.tag, target.value)) +
    tlv("53", "764") +
    (hasAmount ? tlv("54", amountTHB!.toFixed(2)) : "") +
    tlv("58", "TH");
  payload += "6304";
  return payload + crc16ccitt(payload);
}

export function maskPromptPayId(type: PromptPayIdType, id: string) {
  const d = id.replace(/\D/g, "");
  if (d.length < 4) return d;
  return type === "phone" ? `${d.slice(0, 3)}-xxx-${d.slice(-4)}` : `${"x".repeat(d.length - 4)}${d.slice(-4)}`;
}
