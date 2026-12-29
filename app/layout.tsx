import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Quicksand, Nunito_Sans } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Script from "next/script";
import { connection } from "next/server";
import { SITE_NAME, SITE_URL } from "@/lib/megans-sourdough";
import { COLORS } from "@/lib/colors";
import { RECAPTCHA_SITE_KEY } from "@/lib/recaptcha-client";
import { LenaForCustomers, getSiteNav } from "@/lib/pilot-light";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const nunito = Nunito_Sans({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — Fresh Sourdough, Baked to Order`, template: `%s — ${SITE_NAME}` },
  description:
    "Megan’s Sourdough bakes naturally leavened loaves, scones, and cookies by hand in small batches — made fresh to order for pickup or local delivery.",
  applicationName: SITE_NAME,
  appleWebApp: { title: SITE_NAME },
  openGraph: { siteName: SITE_NAME, type: "website" },
  formatDetection: { email: false, address: false, telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: COLORS.cream,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page is made when it's asked for: one made at deploy would keep a menu link whose add-on is off since.
  await connection();
  const nav = await getSiteNav([
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/order", label: "Order", addon: "ecommerce" },
    { href: "/faq", label: "FAQ" },
    { href: "/contact", label: "Contact" },
  ]);

  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${quicksand.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">Skip to content</a>
        <Navigation links={nav.links} />
        {children}
        <Footer columns={nav.footer} />
        {/* The chat with the shop (Pilot Light's Lena for customers, with Lena's answers off: messages wait for Megan). */}
        <LenaForCustomers />
        {RECAPTCHA_SITE_KEY && <Script src={`https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`} strategy="afterInteractive" />}
      </body>
    </html>
  );
}
