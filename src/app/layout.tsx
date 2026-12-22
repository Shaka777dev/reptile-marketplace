import type { Metadata, Viewport } from "next";
import { Anuphan } from "next/font/google";
import { Analytics } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";
import "./globals.css";

// One family for everything: Anuphan is drawn for Thai and Latin together, so the two languages match.
const sans = Anuphan({ subsets: ["latin", "thai"], variable: "--font-sans-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name}: ${siteConfig.tagline}`, template: "%s" },
  description: siteConfig.description,
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-dvh">{children}<Analytics /></body>
    </html>
  );
}
