import type { Metadata } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import SiteFrame from "@/components/layout/site-frame";
import "./globals.css";

const bodyFont = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
});

const displayFont = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nelson González — Laboratorio personal",
  description:
    "Productos, juegos y herramientas construidos por Nelson González.",
  keywords: [
    "Portfolio personal",
    "Productos digitales",
    "Juegos web",
    "Next.js",
    "TypeScript",
  ],
  authors: [{ name: "Nelson González" }],
  openGraph: {
    title: "Nelson González - Frontend Developer",
    description: "Un laboratorio personal de productos, juegos y herramientas.",
    type: "website",
    locale: "es_ES",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-theme="light" suppressHydrationWarning>
      <body
        className={`${bodyFont.variable} ${displayFont.variable} antialiased`}
      >
        <SiteFrame>{children}</SiteFrame>
      </body>
    </html>
  );
}
