import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Wrong passwords are counted per email, so a stranger who knows an address could keep it locked. To stop that,
 * the owner is counted separately from strangers:
 *   - a device that has signed in before carries a signed cookie and has its own count;
 *   - the private administrator page has its own count, which the public page can't touch.
 * Everyone still gets the same number of tries, and the per-connection limit applies to all.
 */
const COOKIE = "bs_device";
const DAYS = 180;

function sign(text: string) {
  const key = process.env.APP_ENCRYPTION_KEY;
  if (!key) throw new Error("APP_ENCRYPTION_KEY is not configured");
  return createHmac("sha256", key).update(`login-limit:${text}`).digest("hex");
}

async function knownDevice(email: string): Promise<string | null> {
  try {
    const [id, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
    if (!id || !sig || !/^[0-9a-f]{32}$/.test(id)) return null;
    const expected = sign(`${id}:${email}`);
    return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? id : null;
  } catch {
    return null;
  }
}

/** The name wrong tries are counted under. Signed, so nobody can type an "email" that lands on another count. */
export async function limitName(email: string, privateDoor = false): Promise<string> {
  const device = await knownDevice(email);
  try {
    if (device) return `device:${sign(device)}`;
    if (privateDoor) return `door:${sign(`door:${email}`)}`;
  } catch { /* key missing: count under the email */ }
  return email;
}

/** After a successful sign-in: remember this device for this email. */
export async function rememberDevice(email: string) {
  try {
    if (await knownDevice(email)) return;
    const id = randomBytes(16).toString("hex");
    (await cookies()).set(COOKIE, `${id}.${sign(`${id}:${email}`)}`, {
      path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: DAYS * 86400,
    });
  } catch { /* sign-in still works without it */ }
}
