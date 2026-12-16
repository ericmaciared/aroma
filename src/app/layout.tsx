import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Instrument_Serif, Inter } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

const serif = Instrument_Serif({ variable: "--font-serif", weight: "400", subsets: ["latin"] });
const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Scent atlas", template: "%s · Scent atlas" },
  description: "An editorial, visual perfume directory.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

async function AuthLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? <Link href="/account">Account</Link> : <Link href="/login">Sign in</Link>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <nav className="top">
          <Link className="logo" href="/">Scent atlas</Link>
          <Suspense fallback={<Link href="/login">Sign in</Link>}>
            <AuthLink />
          </Suspense>
        </nav>
        {children}
      </body>
    </html>
  );
}
