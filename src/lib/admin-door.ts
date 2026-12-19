import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * The administrator signs in at /k/{ADMIN_LOGIN_KEY}, never on the public
 * sign-in page. The key lives only in the hosting settings, because this
 * repository is public. Until a key of 20+ characters is set, admins can still
 * use /login, so nobody is locked out by a missing setting.
 */
const MIN_LENGTH = 20;
const key = () => (process.env.ADMIN_LOGIN_KEY ?? "").trim();
const digest = (s: string) => createHash("sha256").update(s).digest();

export const adminDoorEnabled = () => key().length >= MIN_LENGTH;

export function isAdminDoor(given: unknown): boolean {
  return adminDoorEnabled() && typeof given === "string" && timingSafeEqual(digest(given), digest(key()));
}
