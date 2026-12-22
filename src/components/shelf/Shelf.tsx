"use client";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import type { PerfumeCard } from "@/lib/catalog/types";
import { analyse, type Catalogue } from "@/lib/shelf/analyse";
import { useCollection } from "@/lib/shelf/store";
import { Coverage, Gaps } from "./Coverage";
import { Standing } from "./Standing";
import styles from "./Shelf.module.css";

/** The signed-in person's own shelf. */
export function MyShelf({ catalogue }: { catalogue: Catalogue }) {
  const { user, perfumes, houses, waiting, error } = useCollection();
  return (
    <>
      {error && <p className={`notice error ${styles.error}`} role="alert">{error}</p>}
      <Shelf perfumes={perfumes} catalogue={catalogue} loading={waiting} houses={houses} signedOut={user === null} />
    </>
  );
}

type Brand = { name: string; count: number; bottles: { p: PerfumeCard; /** Shown when the same perfume is there in another strength. */ strength: string | null }[] };

function byBrand(perfumes: PerfumeCard[]): Brand[] {
  const brands = new Map<string, PerfumeCard[]>();
  for (const p of perfumes) brands.set(p.house.name, [...(brands.get(p.house.name) ?? []), p]);
  return [...brands].sort(([a], [b]) => a.localeCompare(b)).map(([name, list]) => ({
    name, count: list.length,
    bottles: list.sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ p, strength: list.some((q) => q !== p && q.name === p.name) ? p.concentration : null })),
  }));
}

/** The same places before the bottles have loaded. Until the houses are known too, one ledge of them. */
function placesFor(houses: string[] | undefined): Brand[] {
  if (!houses) return [{ name: "", count: ONE_LEDGE, bottles: [] }];
  const counts = new Map<string, number>();
  for (const h of houses) counts.set(h, (counts.get(h) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count, bottles: [] }));
}
/** Enough to fill a ledge on the widest screen. */
const ONE_LEDGE = 11;

const matches = (p: PerfumeCard, words: string[]) => { const text = `${p.name} ${p.house.name}`.toLowerCase(); return words.every((w) => text.includes(w)); };

type ShelfProps = { perfumes: PerfumeCard[]; catalogue: Catalogue; loading?: boolean; /** The house of every bottle that's loading, once known. */ houses?: string[]; signedOut?: boolean };

/** A collection: what it's like, then every bottle on lit ledges, grouped by brand. The same for one bottle or hundreds. */
export function Shelf({ perfumes, catalogue, loading = false, houses, signedOut = false }: ShelfProps) {
  const [find, setFind] = useState("");
  const analysis = useMemo(() => (loading ? null : analyse(perfumes, catalogue)), [loading, perfumes, catalogue]);
  const query = find.trim();
  const brands = useMemo(() => {
    if (loading) return placesFor(houses);
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return byBrand(words.length ? perfumes.filter((p) => matches(p, words)) : perfumes);
  }, [loading, houses, perfumes, query]);

  if (loading ? houses?.length === 0 : !perfumes.length)
    return (
      <div className={styles.wall}>
        <header className={styles.head}>
          <div className={styles.say}><Title /><p className={styles.line}>{signedOut ? "Sign in to see your bottles." : "Nothing on it yet. Find a perfume you own and add it from its page."}</p></div>
        </header>
        <p className={styles.action}>{signedOut ? <Link href="/login?next=/account/shelf" className="button">Sign in</Link> : <Link href="/search" className="button">Find a perfume</Link>}</p>
      </div>
    );

  return (
    <div className={styles.wall} aria-busy={loading || undefined}>
      <header className={styles.head}>
        <div className={styles.say}>
          <Title />
          <p className={styles.line}>{analysis ? `${perfumes.length} ${perfumes.length === 1 ? "bottle" : "bottles"}. ${analysis.line}` : <i className="ghost-line pulse" />}</p>
          <p className={styles.gaps}>{analysis ? <Gaps {...analysis} /> : <i className="ghost-line pulse" />}</p>
        </div>
        <Coverage analysis={analysis} places={catalogue.length} />
        <input type="search" className={styles.find} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a bottle or brand" aria-label="Find in your collection" autoComplete="off" />
      </header>

      <div className={styles.brands} data-one={(loading && !houses) || undefined}>
        {brands.map((b) => (
          <section key={b.name} className={styles.brand} style={{ "--n": b.count } as CSSProperties}>
            <h2 className={styles.name}>{b.name ? <span>{b.name}{b.count > 1 && <span className={styles.count}> {b.count}</span>}</span> : <i className="ghost-line pulse" />}</h2>
            <ul className={styles.bottles}>
              {loading
                ? Array.from({ length: b.count }, (_, i) => <li key={i} aria-hidden><span className={styles.bottle}><Standing /></span><span className={styles.caption}><i className="ghost-line pulse" /></span></li>)
                : b.bottles.map(({ p, strength }) => (
                  <li key={p.slug}>
                    <Link href={`/perfume/${p.slug}`} title={p.name}>
                      <span className={styles.bottle}><Standing perfume={p} sizes="240px" /></span>
                      <span className={styles.caption}><span>{p.name}{strength && <span className={styles.strength}> {strength}</span>}</span></span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="sr-only" role="status">{query && !loading && `${brands.reduce((n, b) => n + b.count, 0)} found`}</p>
      {query && !loading && !brands.length && (
        <div className={styles.action}>
          <p>Nothing called &ldquo;{query}&rdquo; in your collection.</p>
          <Link href={`/search?${new URLSearchParams({ q: query })}`} className="button">Look in all perfumes</Link>
        </div>
      )}
    </div>
  );
}

const Title = () => <h1 className={styles.title}>Your <em>shelf</em></h1>;
