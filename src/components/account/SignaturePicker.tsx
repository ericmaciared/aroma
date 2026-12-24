"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Standing } from "@/components/shelf/Standing";
import type { PerfumeCard } from "@/lib/catalog/types";
import { useCollection } from "@/lib/shelf/store";
import styles from "./SignaturePicker.module.css";

/** How long to wait after the last key before searching. */
const PAUSE = 250;
type Found = { q: string; items: PerfumeCard[] | null };

type Props = { open: boolean; chosen: PerfumeCard | null; known: PerfumeCard[]; onChoose: (p: PerfumeCard | null) => void; close: ReactNode };

/** Your own bottles first, then well-known ones; typing searches every perfume. */
export function SignaturePicker({ open, chosen, known, onChoose, close }: Props) {
  const { perfumes: mine } = useCollection();
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found>({ q: "", items: [] });
  const q = text.trim();

  useEffect(() => {
    if (!q) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const res = await fetch(`/api/perfumes?${new URLSearchParams({ q })}`, { signal: stop.signal });
        if (!res.ok) throw new Error(`/api/perfumes answered ${res.status}`);
        setFound({ q, items: await res.json() });
      } catch (e) {
        if (stop.signal.aborted) return;
        console.error("Perfume search failed:", e);
        setFound({ q, items: null });
      }
    }, PAUSE);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q]);

  const have = new Set(mine.map((p) => p.slug));
  // While a search runs, the last list stays.
  const list = q && found.q ? found.items ?? [] : [...mine, ...known.filter((p) => !have.has(p.slug))];
  const done = q !== "" && found.q === q;

  return (
    <div className={styles.picker}>
      <div className={styles.head}>
        <h2 tabIndex={-1}>Which perfume is <em>most you?</em></h2>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find any perfume" aria-label="Find any perfume" autoComplete="off" />
        {close}
      </div>
      <p className={styles.status} role="status">
        {done && (found.items === null ? "The search didn't work. Try again in a moment." : !found.items.length && `Nothing called “${q}”. Try another spelling.`)}
      </p>
      {/* Closed, the bottles aren't drawn, so the page doesn't load images nobody asked for. */}
      <ul className={styles.list}>
        {open && list.map((p) => (
          <li key={p.slug}>
            <button type="button" aria-pressed={p.slug === chosen?.slug} onClick={() => onChoose(p)}>
              <span className={styles.bottle}><Standing perfume={p} sizes="140px" /></span>
              <span className={styles.brand}>{p.house.name}</span>
              <span className={styles.name}>{p.name}</span>
              {p.concentration && <span className={styles.brand}>{p.concentration}</span>}
            </button>
          </li>
        ))}
      </ul>
      {chosen && <button type="button" className={styles.remove} onClick={() => onChoose(null)}>Remove your signature</button>}
    </div>
  );
}
