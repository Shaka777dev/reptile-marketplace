import type { Metadata, Viewport } from "next";
import { Anuphan, Mali, Young_Serif } from "next/font/google";
import { Analytics } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";
import "./globals.css";

// Young Serif for headings, Anuphan (Thai + Latin, by Thai foundry Cadson Demak) for text,
// Mali (Thai + Latin, hand-lettered) for small handwritten notes.
const display = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display-face", display: "swap" });
const sans = Anuphan({ subsets: ["latin", "thai"], weight: ["400", "500", "600", "700"], variable: "--font-sans-face", display: "swap" });
const hand = Mali({ subsets: ["latin", "thai"], weight: ["500", "600"], variable: "--font-hand-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — ${siteConfig.tagline}`, template: "%s" },
  description: siteConfig.description,
};

export const viewport: Viewport = { themeColor: "#f8f2e7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${hand.variable}`}>
      <body className="min-h-dvh">{children}<Analytics /></body>
    </html>
  );
}
