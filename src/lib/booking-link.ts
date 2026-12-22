/**
 * A customer opens their booking with a private code in the link (?t=CODE). The site also keeps the code in a
 * cookie that only that booking's page receives. When ad scripts run in the visitor's browser, the code is taken
 * out of the address bar so they can't read it, and the page uses the cookie instead.
 */
/** Set while ad scripts run in this browser (the visitor accepted), so the server leaves the code out of redirects. */
export const TRACKED_COOKIE = "bs_tracked";
export const REF_RE = /^[A-Z0-9-]{4,40}$/i;
export const TOKEN_RE = /^[A-Za-z0-9_-]{10,200}$/;

export const bookingCookieName = (reference: string) => `bk_${reference.toUpperCase()}`;

export const bookingCookieOptions = (reference: string) => ({
  path: `/b/${reference}`, httpOnly: true, sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production", maxAge: 60 * 86400,
});
