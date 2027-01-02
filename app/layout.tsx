import "leaflet/dist/leaflet.css";
import type { Metadata } from "next";
import "@fontsource-variable/work-sans";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./site.css";
import { getSiteUrl } from "@/lib/site-url";

const siteUrl = getSiteUrl();
const title = "FarmMind — Field intelligence, grounded in public data";
const description = "Understand field conditions with traceable satellite, weather, soil and crop information. Missing data stays missing; important decisions still need field checks.";

export const metadata: Metadata = {
  title: { default: title, template: "%s | FarmMind" },
  description,
  applicationName: "FarmMind",
  category: "agriculture",
  icons: { icon: "/favicon.svg" },
  ...(siteUrl ? { metadataBase: siteUrl } : {}),
  keywords: ["agriculture", "Pakistan farmers", "crop monitoring", "satellite vegetation", "field planning", "soil data", "weather"],
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "FarmMind",
    locale: "en_PK",
    ...(siteUrl ? { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "FarmMind field intelligence" }], url: siteUrl.toString() } : {})
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    ...(siteUrl ? { images: ["/opengraph-image"] } : {})
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 }
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#f5f2ea" />
      </head>
      <body>{children}</body>
    </html>
  );
}
