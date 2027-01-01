"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { PerfumeCard } from "@/lib/catalog/types";
import { analyse, type Catalogue } from "@/lib/shelf/analyse";
import { useCollection } from "@/lib/shelf/store";
import type { ShelfLabel } from "@/lib/shelf/types";
import { ToPage } from "./ToPage";
import { Profile } from "./Profile";
import { Standing } from "./Standing";
import styles from "./Shelf.module.css";

/** The signed-in person's own shelf. */
export function MyShelf({ catalogue }: { catalogue: Catalogue }) {
  const { user, perfumes, labels, waiting, error } = useCollection();
  return (
    <>
      {error && <p className={`notice error ${styles.error}`} role="alert">{error}</p>}
      <Shelf perfumes={perfumes} catalogue={catalogue} loading={waiting} labels={labels} signedOut={user === null} />
    </>
  );
}

/** Enough places to fill a ledge on the widest screen, for when it isn't known yet what's coming. */
const ONE_LEDGE = 11;

const byBrand = (a: ShelfLabel, b: ShelfLabel) => a.house.name.localeCompare(b.house.name) || a.name.localeCompare(b.name);
const matches = (p: ShelfLabel, words: string[]) => { const text = `${p.name} ${p.house.name}`.toLowerCase(); return words.every((w) => text.includes(w)); };
const twinKey = (p: ShelfLabel) => `${p.house.name} ${p.name}`;

type ShelfProps = { perfumes: PerfumeCard[]; catalogue: Catalogue; loading?: boolean; /** What's loading, once known: the shelf is laid out from the names before the bottles arrive. */ labels?: ShelfLabel[]; signedOut?: boolean };

/** A collection: what it smells of, then every bottle on lit ledges, sorted by brand. The same for one bottle or hundreds. */
export function Shelf({ perfumes, catalogue, loading = false, labels, signedOut = false }: ShelfProps) {
  const [find, setFind] = useState("");
  const analysis = useMemo(() => (loading ? null : analyse(perfumes, catalogue)), [loading, perfumes, catalogue]);
  const query = find.trim();
  const known: ShelfLabel[] | undefined = loading ? labels : perfumes;
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return known?.filter((p) => matches(p, words)).sort(byBrand);
  }, [known, query]);
  // The same perfume in two strengths needs telling apart: those also show the strength.
  const twins = useMemo(() => {
    const seen = new Set<string>(), twice = new Set<string>();
    for (const p of known ?? []) { const k = twinKey(p); if (seen.has(k)) twice.add(k); seen.add(k); }
    return twice;
  }, [known]);
  const bottles = useMemo(() => new Map(perfumes.map((p) => [p.slug, p])), [perfumes]);

  if (known?.length === 0)
    return (
      <div className={styles.wall}>
        <header className={styles.head}>
          <div><Title /><p className={styles.line}>{signedOut ? "Sign in to see your bottles." : "Nothing on it yet. Find a perfume you own and add it from its page."}</p></div>
        </header>
        <p className={styles.action}>{signedOut ? <Link href="/login?next=/account/shelf" className="button">Sign in</Link> : <Link href="/search" className="button">Find a perfume</Link>}</p>
      </div>
    );

  return (
    <div className={styles.wall} aria-busy={loading || undefined}>
      <header className={styles.head}>
        <div>
          <Title />
          <p className={styles.line}>{loading ? <i className="ghost-line pulse" /> : perfumes.length === 1 ? "1 bottle" : `${perfumes.length} bottles`}</p>
        </div>
        <input type="search" className={styles.find} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a bottle or brand" aria-label="Find in your collection" autoComplete="off" />
      </header>
      <Profile analysis={analysis} places={catalogue.length} />

      <ul className={styles.bottles} data-one={!shown || undefined}>
        {shown ? shown.map((p) => (
          <li key={p.slug}>
            <ToPage slug={p.slug} hidden={bottles.get(p.slug)?.hidden}>
              <span className={styles.bottle}><Standing perfume={loading ? undefined : bottles.get(p.slug)} sizes="240px" /></span>
              <span className={styles.caption}>
                <span className={styles.brand}>{p.house.name}</span>
                <span className={styles.name}>{p.name}</span>
                {p.concentration && twins.has(twinKey(p)) && <span className={styles.brand}>{p.concentration}</span>}
              </span>
            </ToPage>
          </li>
        )) : Array.from({ length: ONE_LEDGE }, (_, i) => (
          <li key={i} aria-hidden>
            <span className={styles.bottle}><Standing /></span>
            <span className={styles.caption}><i className="ghost-line pulse" /><i className="ghost-line pulse" /></span>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">{query && shown && `${shown.length} found`}</p>
      {query && shown?.length === 0 && (
        <div className={styles.action}>
          <p>Nothing called &ldquo;{query}&rdquo; in your collection.</p>
          <Link href={`/search?${new URLSearchParams({ q: query })}`} className="button">Look in all perfumes</Link>
        </div>
      )}
    </div>
  );
}

const Title = () => <h1 className={styles.title}>Your <em>shelf</em></h1>;
