import type { Metadata, Viewport } from "next";
import { Nunito, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { WaterBackground } from "@/components/water-background";
import "./globals.css";

// Nunito: rounded, warm and highly legible, which suits a platform kids read.
// Self-hosted by next/font, so there is no external request (good for LCP).
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Runtime-resolved so the deployed URL is correct: NEXT_PUBLIC_* is inlined at
// build time (the CI image has no domain then), but BETTER_AUTH_URL is a plain
// server env read when this module loads inside the container.
const siteUrl = (
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3005"
).replace(/\/+$/, "");

const description =
  "Jogos feitos por crianças, para crianças — publique o seu e jogue direto no navegador, sem instalar nada. Pygame, microStudio e MakeCode.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Parke Games — jogos feitos por crianças, para crianças",
    template: "%s · Parke Games",
  },
  description,
  applicationName: "Parke Games",
  manifest: "/manifest.webmanifest",
  keywords: [
    "jogos para crianças",
    "jogos infantis",
    "programação para crianças",
    "Pygame",
    "microStudio",
    "MakeCode Arcade",
    "jogos no navegador",
    "criar jogos",
    "Parke Games",
  ],
  authors: [{ name: "Parke Games" }],
  creator: "Parke Games",
  publisher: "Parke Games",
  category: "games",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/icon-64.png", type: "image/png", sizes: "64x64" },
      { url: "/brand/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/brand/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    title: "Parke Games",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: "website",
    siteName: "Parke Games",
    title: "Parke Games — jogos feitos por crianças, para crianças",
    description,
    url: siteUrl,
    locale: "pt_BR",
    images: [
      { url: "/brand/og.png", width: 1200, height: 630, alt: "Parke Games" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Parke Games — jogos feitos por crianças, para crianças",
    description,
    images: ["/brand/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

// Rich result for search engines (WebSite + SearchAction stub).
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Parke Games",
  url: siteUrl,
  description,
  inLanguage: "pt-BR",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${nunito.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground flex min-h-full flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <WaterBackground />
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
