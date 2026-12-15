import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Bot check without third-party CAPTCHAs: the page embeds a signed timestamp.
 * A submission must come back with a valid signature, not too fast (bots fill
 * forms instantly) and not stale. Signed with APP_ENCRYPTION_KEY.
 */
function sign(ts: string) {
  const key = process.env.APP_ENCRYPTION_KEY;
  if (!key) throw new Error("APP_ENCRYPTION_KEY is not configured");
  return createHmac("sha256", key).update(`form:${ts}`).digest("base64url");
}

export function issueFormToken() {
  const ts = Date.now().toString();
  return `${ts}.${sign(ts)}`;
}

export function checkFormToken(token: unknown, { minSeconds = 4, maxHours = 12 } = {}): "ok" | "too_fast" | "expired" | "invalid" {
  if (typeof token !== "string" || !/^\d{13}\.[A-Za-z0-9_-]{20,}$/.test(token)) return "invalid";
  const [ts, sig] = token.split(".");
  const expected = sign(ts);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return "invalid";
  const age = Date.now() - Number(ts);
  if (age < minSeconds * 1000) return "too_fast";
  if (age > maxHours * 3600 * 1000) return "expired";
  return "ok";
}
