import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const supabaseHost = new URL(supabaseUrl).hostname;
const isProd = process.env.NODE_ENV === "production";

// Content Security Policy: what the browser may load and where it may send data.
// - scripts only from this site (Next.js needs inline bootstrap scripts)
// - images from this site, Supabase storage and data/blob (PromptPay QR, upload previews)
// - data only to this site and Supabase (direct uploads)
// - forms only to this site and Stripe Checkout; no framing, plugins or <base> tricks
// Ad measurement (Meta Pixel, Google tag) only loads after visitors accept cookies.
const adScripts = "https://connect.facebook.net https://www.googletagmanager.com";
const adImages = "https://www.facebook.com https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://*.google.com https://*.doubleclick.net";
const adConnect = "https://www.facebook.com https://connect.facebook.net https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.doubleclick.net https://*.google.com";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} ${adScripts}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseUrl} ${adImages}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseUrl} ${supabaseUrl.replace(/^http/, "ws")} ${adConnect}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const noIndex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
const noStore = [{ key: "Cache-Control", value: "private, no-store" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,            // don't advertise the framework
  productionBrowserSourceMaps: false, // no source code in the browser
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" },
      ...(isProd ? [] : [{ protocol: "http" as const, hostname: "127.0.0.1", pathname: "/storage/v1/object/public/**" }]),
    ],
    dangerouslyAllowSVG: false,
  },
  experimental: {
    serverActions: { bodySizeLimit: "11mb" }, // operator applications carry up to 2 files of 5 MB
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      { source: "/manage/:path*", headers: [...noIndex, ...noStore] },
      { source: "/b/:path*", headers: [...noIndex, ...noStore, { key: "Referrer-Policy", value: "strict-origin" }] }, // never pass a private link on
      { source: "/k/:path*", headers: [...noIndex, ...noStore, { key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/login", headers: noIndex },
      { source: "/forgot-password", headers: noIndex },
      { source: "/auth/:path*", headers: [...noIndex, ...noStore] },
    ];
  },
};

export default nextConfig;
