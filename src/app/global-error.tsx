"use client";
import Link from "next/link";
import { useEffect, useTransition } from "react";
import "./globals.css";

/** Only when the root layout itself fails: its own page, so it can't rely on the nav or fonts. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const [trying, startTrying] = useTransition();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · Aroma</title>
        <main className="band">
          <div className="wrap">
            <p className="label mute">aroma.</p>
            <h1 style={{ marginTop: 12, fontFamily: "Georgia, serif" }}>Aroma didn’t load.</h1>
            <p className="lead" style={{ marginTop: 20 }}>It’s on our side, not yours. Try again in a moment.</p>
            <div className="row">
              <button className="button" onClick={() => startTrying(retry)} disabled={trying}>{trying ? "Trying again…" : "Try again"}</button>
              <Link href="/" className="button ghost">Home</Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
