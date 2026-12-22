"use client";
import Link from "next/link";
import { setLoved, setStatus, useShelf } from "@/lib/shelf/store";
import type { ShelfStatus } from "@/lib/shelf/types";
import { flyToShelf } from "./fly";
import styles from "./SaveControls.module.css";

const CHOICES: { status: ShelfStatus; label: string }[] = [
  { status: "have", label: "Have" },
  { status: "want", label: "Want" },
  { status: "tried", label: "Tried" },
];

/** A little bottle: full when you have it, empty when you want it, part used when you've tried it. */
function Glyph({ status }: { status: ShelfStatus }) {
  return (
    <svg viewBox="0 0 15 20" aria-hidden>
      <path d="M5 1h5v4H5zM2 7h11v12H2z" fill={status === "have" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      {status === "tried" && <path d="M2 14h11v5H2z" fill="currentColor" />}
    </svg>
  );
}

/** Save a perfume in one tap: have it, want it or tried it, and a heart for the ones you like. Works signed out. */
export function SaveControls({ slug, name }: { slug: string; name: string }) {
  const { ready, user, items, loved, error } = useShelf();
  const status = items[slug]?.status;
  const love = loved.includes(slug);

  function choose(next: ShelfStatus) {
    const off = status === next;
    setStatus(slug, off ? null : next);
    if (!off && next === "have") flyToShelf();
  }

  return (
    <div className={styles.save}>
      <div className={styles.row}>
        <div className={styles.choices} role="group" aria-label={`Save ${name}`}>
          {CHOICES.map((c) => (
            <button key={c.status} type="button" disabled={!ready} aria-pressed={status === c.status} onClick={() => choose(c.status)}>
              <Glyph status={c.status} />{c.label}
            </button>
          ))}
        </div>
        <button type="button" className={styles.love} disabled={!ready} aria-pressed={love} aria-label={`Love ${name}`} onClick={() => setLoved(slug, !love)}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M12 20S4 14.8 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 14.8 12 20 12 20z" /></svg>
        </button>
      </div>
      <p className={`${styles.hint} small mute`} aria-live="polite">
        {error ? <span className={styles.error}>{error}</span> : (
          <>
            {status === "have" && <>On <Link href="/shelf">your shelf</Link>. <button type="button" onClick={() => setStatus(slug, "had")}>Finished it?</button></>}
            {status === "want" && <>On your <Link href="/shelf">want list</Link>.</>}
            {status === "tried" && <>Kept with <Link href="/shelf">what you&rsquo;ve tried</Link>.{!love && " Tap the heart if you liked it."}</>}
            {status === "had" && <>You finished this one. <button type="button" onClick={() => setStatus(slug, null)}>Remove</button></>}
            {!status && love && <>Loved.</>}
            {ready && user === null && (status || love) && <> <Link href={`/login?next=/perfume/${slug}`}>Sign in</Link> to keep it.</>}
          </>
        )}
      </p>
    </div>
  );
}
