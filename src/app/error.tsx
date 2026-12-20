"use client";
import Link from "next/link";
import { useEffect, useTransition } from "react";

/** When a page fails (the catalogue can't be reached, say): a calm message and a way to try again. The nav and footer stay. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const [trying, startTrying] = useTransition();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="band">
      <div className="wrap">
        <p className="label mute">Something went wrong</p>
        <h1 style={{ marginTop: 12 }}>This page didn’t load.</h1>
        <p className="lead" style={{ marginTop: 20 }}>It’s on our side, not yours. Try again in a moment; if it keeps happening, the catalogue may be briefly offline.</p>
        <div className="row">
          <button className="button" onClick={() => startTrying(retry)} disabled={trying} data-pending={trying || undefined}>{trying ? "Trying again…" : "Try again"}</button>
          <Link href="/" className="button ghost">Home</Link>
        </div>
      </div>
    </main>
  );
}
