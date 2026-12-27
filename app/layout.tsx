import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FarmMind — Field intelligence, grounded in data",
  description: "Field-level agricultural intelligence built from public satellite, weather, soil and solar datasets. Missing data is shown, never invented.",
  applicationName: "FarmMind",
  icons: { icon: "/favicon.svg" },
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  alternates: { canonical: "/" },
  openGraph: {
    title: "FarmMind — Field intelligence, grounded in data",
    description: "A transparent field scan using public earth-observation and weather data.",
    type: "website"
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
