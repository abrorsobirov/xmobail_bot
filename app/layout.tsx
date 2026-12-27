import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { GATE } from "@/lib/gate";
import "./globals.css";

const onest = Onest({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font" });
export const metadata: Metadata = {
  metadataBase: new URL("https://xmobail.vercel.app"), title: "xmobail", description: "Telefon va aksessuarlar: naqd yoki 3 oyga muddatli to'lov",
  openGraph: { siteName: "xmobail", type: "website", images: [{ url: "/site/og.jpg", width: 1200, height: 630 }] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, viewportFit: "cover", themeColor: "#0a0b0d" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={onest.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: GATE }} /></head>
      <body>
        {children}
      </body>
    </html>
  );
}
