import { SITE_URL } from "@/lib/site";
import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/seo";
import { Montserrat, Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { SessionManager } from "@/components/auth/SessionManager";
import { FloatingContact } from "@/components/layout/FloatingContact";
import { MetaPixelProvider } from "@/components/tracking/MetaPixelProvider";
import { GoogleAdsProvider } from "@/components/tracking/GoogleAdsProvider";
import { Analytics } from "@vercel/analytics/next";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "La Rioja - Formación Laboral para Personas con Discapacidad Intelectual",
    template: "%s | La Rioja",
  },
  description:
    "Formando futuros e integrando vidas: Centro especializado en la formación laboral y el desarrollo integral para personas con discapacidad intelectual en El Salvador.",
  keywords: [
    "discapacidad intelectual",
    "formación laboral",
    "El Salvador",
    "San Salvador",
    "inclusión social",
    "centro de formación",
    "La Rioja",
    "desarrollo integral",
    "educación especial",
  ],
  authors: [{ name: "La Rioja" }],
  creator: "La Rioja",
  publisher: "La Rioja",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "es_SV",
    url: SITE_URL,
    siteName: "La Rioja",
    title:
      "La Rioja - Formación Laboral para Personas con Discapacidad Intelectual",
    description:
      "Formando futuros e integrando vidas: Centro especializado en la formación laboral y el desarrollo integral para personas con discapacidad intelectual en El Salvador.",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title:
      "La Rioja - Formación Laboral para Personas con Discapacidad Intelectual",
    description:
      "Formando futuros e integrando vidas: Centro especializado en la formación laboral y el desarrollo integral para personas con discapacidad intelectual en El Salvador.",
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48 96x96", type: "image/x-icon" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.json",
  // Search Console: si se verifica con etiqueta HTML, pegar el código en la
  // variable NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION de Vercel (sin la etiqueta,
  // solo el valor de content). Sin la variable no se agrega nada.
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export const viewport = {
  themeColor: "#0056b3",
  width: "device-width",
  initialScale: 1,
};

/**
 * Root Layout component for the application.
 * @param {Object} props - Component props.
 * @param {React.ReactNode} props.children - Child components to render.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${montserrat.variable} ${inter.variable} font-inter antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <SessionManager />
          <MetaPixelProvider />
          <GoogleAdsProvider />
          {children}
          <FloatingContact />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
