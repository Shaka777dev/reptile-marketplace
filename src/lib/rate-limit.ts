import "server-only";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/admin";

export type AttemptKind =
  | "login" | "reset_request" | "reset_verify" | "password_change"
  | "booking" | "payment_report" | "enquiry" | "checkout_retry" | "application";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64);
}

/** Seconds to wait before another attempt is allowed (0 = go ahead).
 *  Fails open if the limiter itself errors, so a DB hiccup never locks everyone out. */
export async function attemptWait(kind: AttemptKind, identifier: string, ip: string): Promise<number> {
  try {
    const { data, error } = await createServiceClient().rpc("auth_attempt_check", {
      p_kind: kind, p_identifier: identifier.toLowerCase(), p_ip: ip,
    });
    if (error) { console.error("auth_attempt_check", error.message); return 0; }
    return Number(data) || 0;
  } catch (e) {
    console.error("auth_attempt_check", e);
    return 0;
  }
}

export async function recordAttempt(kind: AttemptKind, identifier: string, ip: string, success: boolean) {
  try {
    const { error } = await createServiceClient().rpc("auth_attempt_record", {
      p_kind: kind, p_identifier: identifier.toLowerCase(), p_ip: ip, p_success: success,
    });
    if (error) console.error("auth_attempt_record", error.message);
  } catch (e) {
    console.error("auth_attempt_record", e);
  }
}

export function waitMessage(seconds: number, what = "attempts") {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  return `Too many ${what}. For your security, please wait ${mins} minute${mins === 1 ? "" : "s"} and try again.`;
}
