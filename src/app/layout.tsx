import type { Metadata, Viewport } from "next";
import { Anuphan, Fahkwang } from "next/font/google";
import { Analytics } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";
import "./globals.css";

// Both are drawn for Thai and Latin together, so the two languages match: Fahkwang for headings, Anuphan for reading.
const display = Fahkwang({ subsets: ["latin", "thai"], weight: ["500"], variable: "--font-display-face", display: "swap" });
const sans = Anuphan({ subsets: ["latin", "thai"], variable: "--font-sans-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — ${siteConfig.tagline}`, template: "%s" },
  description: siteConfig.description,
};

export const viewport: Viewport = { themeColor: "#35122b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-dvh">{children}<Analytics /></body>
    </html>
  );
}
