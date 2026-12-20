import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Instrument_Serif, Manrope } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { FieldMemory, Nav, NavAccount, NavPending } from "@/components/ui";
import { Footer } from "@/components/site";
import { DevBar } from "@/components/dev";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", weight: ["400", "500", "600"], subsets: ["latin", "latin-ext"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", weight: "400", style: ["normal", "italic"], subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: { default: "Aroma: every perfume, in one open room", template: "%s · Aroma" },
  description: "An open, visual atlas of perfumes: notes, accords, how long each one lasts, and what it feels like to wear.",
  openGraph: { siteName: "Aroma", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#161614" },
  ],
};

async function AuthLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <NavAccount signedIn={!!data?.claims} />;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} ${instrument.variable}`}>
      <body>
        <Nav account={<Suspense fallback={<NavPending />}><AuthLink /></Suspense>} />
        {children}
        <Footer account={<Suspense fallback={<span aria-hidden style={{ visibility: "hidden" }}>Account</span>}><AuthLink /></Suspense>} />
        <FieldMemory />
        <Suspense fallback={null}><DevBar /></Suspense>
      </body>
    </html>
  );
}
