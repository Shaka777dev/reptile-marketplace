import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Inter, Noto_Sans_Thai } from "next/font/google";
import { Analytics } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";
import "./globals.css";

const display = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-display-face", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans-face", display: "swap" });
const thai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-thai-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — ${siteConfig.tagline}`, template: "%s" },
  description: siteConfig.description,
};

export const viewport: Viewport = { themeColor: "#fbfaf7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${thai.variable}`}>
      <body className="min-h-dvh">{children}<Analytics /></body>
    </html>
  );
}
