"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { askToAdd, setOwned, useShelf } from "@/lib/shelf/store";
import styles from "./AddToCollection.module.css";

/** Slides open and shut sideways. What's inside can't be reached while it's shut. */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return <span className={styles.fold} data-open={open || undefined} inert={!open}><span>{children}</span></span>;
}

/**
 * One small button. The first press adds the perfume; after that the button says it's in the collection,
 * and pressing it opens what else can be done. Signed out, it opens a link to sign in.
 * `solid` fills it in until the perfume is in the collection.
 */
export function AddToCollection({ slug, name, solid }: { slug: string; name: string; solid?: boolean }) {
  const { user, ready, items, error } = useShelf();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const owned = slug in items;

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); document.removeEventListener("keydown", escape); };
  }, [open]);

  function press() {
    if (user === null || owned) setOpen(!open);
    else setOwned(slug, true);
  }
  function takeOff() {
    setOwned(slug, false);
    setOpen(false);
    button.current?.focus();
  }

  return (
    <div ref={root} className={styles.add}>
      <div className={styles.pill} data-open={open || undefined} data-solid={solid ? (owned || open ? "done" : "") : undefined}>
        <button ref={button} type="button" className={styles.main} onClick={press} disabled={!(ready || user === null)}
          aria-expanded={owned || user === null ? open : undefined} aria-label={owned ? `${name} is in your collection` : `Add ${name} to your collection`}>
          <svg viewBox="0 0 20 20" data-on={owned || undefined} aria-hidden><path d="M10 4v12" /><path d="M4 10h12" /><path d="M4.5 10.5 8.5 14.5 15.5 6" pathLength={1} /></svg>
          <Fold open={!owned && !open}>Add to collection</Fold>
          <Fold open={owned && !open}>In your collection</Fold>
        </button>
        <Fold open={open}>
          {user === null
            ? <Link href={`/login?next=/perfume/${slug}`} onClick={() => askToAdd(slug)}>Sign in to add it</Link>
            : <><Link href="/account/shelf">See your shelf</Link><button type="button" onClick={takeOff}>Remove</button></>}
        </Fold>
      </div>
      {error && <p className={`${styles.error} small`} role="alert">{error}</p>}
    </div>
  );
}
