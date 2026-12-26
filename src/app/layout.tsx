import type { Metadata, Viewport } from "next";
import { Cinzel, Cinzel_Decorative, Cormorant_Garamond, Pinyon_Script } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", weight: ["400", "500", "600", "700"] });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});
const deco = Cinzel_Decorative({ subsets: ["latin"], variable: "--font-deco", weight: ["700", "900"] });
const script = Pinyon_Script({ subsets: ["latin"], variable: "--font-script", weight: "400" });

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://angga-isra.online").trim();
const siteUrl = (/^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : `https://${rawSiteUrl}`).replace(/\/$/, "");
const ogImageUrl = `${siteUrl}/assets/og-couple.jpg?v=2`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Angga Okta Pratama & Isra Raini",
  description: "Resepsi pernikahan Angga Okta Pratama & Isra Raini pada hari Sabtu, 30 Januari 2027",
  openGraph: {
    title: "Angga Okta Pratama & Isra Raini",
    description: "Resepsi pernikahan Angga Okta Pratama & Isra Raini pada hari Sabtu, 30 Januari 2027",
    url: siteUrl,
    siteName: "Undangan Angga & Isra",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: ogImageUrl,
        width: 800,
        height: 800,
        type: "image/jpeg",
        alt: "Angga Okta Pratama & Isra Raini",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Angga Okta Pratama & Isra Raini",
    description: "Resepsi pernikahan Angga Okta Pratama & Isra Raini pada hari Sabtu, 30 Januari 2027",
    images: [ogImageUrl],
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1a0708",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${cinzel.variable} ${cormorant.variable} ${script.variable} ${deco.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
