import type { Metadata, Viewport } from "next";
import { Anuphan, Kanit } from "next/font/google";
import { Analytics } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";
import "./globals.css";

// Both families are drawn for Thai and Latin together, so the two languages match.
const display = Kanit({ subsets: ["latin", "thai"], weight: ["600", "700", "800"], style: ["normal", "italic"], variable: "--font-display-face", display: "swap" });
const sans = Anuphan({ subsets: ["latin", "thai"], variable: "--font-sans-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — ${siteConfig.tagline}`, template: "%s" },
  description: siteConfig.description,
};

export const viewport: Viewport = { themeColor: "#005a6b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-dvh">{children}<Analytics /></body>
    </html>
  );
}
