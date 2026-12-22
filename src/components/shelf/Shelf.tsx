"use client";
import Link from "next/link";
import { useMemo } from "react";
import type { PerfumeCard } from "@/lib/catalog/types";
import { describe } from "@/lib/shelf/describe";
import { useCollection } from "@/lib/shelf/store";
import { Standing } from "./Standing";
import styles from "./Shelf.module.css";

/** The signed-in person's own shelf. */
export function MyShelf() {
  const { user, perfumes, total, waiting, error } = useCollection();
  return (
    <>
      {error && <p className={`notice error ${styles.error}`} role="alert">{error}</p>}
      <Shelf perfumes={perfumes} loading={waiting} total={total} signedOut={user === null} />
    </>
  );
}

type ShelfProps = { perfumes: PerfumeCard[]; loading?: boolean; /** How many are loading, once that's known. */ total?: number; signedOut?: boolean };

/** Enough places to fill one ledge on the widest screen, for when it isn't known yet how many bottles are coming. */
const ONE_LEDGE = 24;

/** A collection, sorted by house: every bottle on a lit ledge with its name under it. The same shelf for one bottle or hundreds. */
export function Shelf({ perfumes, loading = false, total, signedOut = false }: ShelfProps) {
  const sorted = useMemo(() => [...perfumes].sort((a, b) => a.house.name.localeCompare(b.house.name) || a.name.localeCompare(b.name)), [perfumes]);
  // The same perfume in two strengths needs telling apart: those also show the strength.
  const twins = useMemo(() => {
    const seen = new Set<string>(), twice = new Set<string>();
    for (const p of perfumes) { const k = `${p.house.slug} ${p.name}`; if (seen.has(k)) twice.add(k); seen.add(k); }
    return twice;
  }, [perfumes]);
  const empty = loading ? total === 0 : !perfumes.length;
  return (
    <div className={styles.wall} aria-busy={loading || undefined}>
      <header className={styles.head}>
        <h1 className={styles.title}>Your <em>shelf</em></h1>
        <p className={styles.line}>
          {loading && !empty ? <i className={`ghost-line pulse ${styles.ghostLine}`} />
            : empty ? "Nothing on it yet."
            : `${perfumes.length} ${perfumes.length === 1 ? "bottle" : "bottles"}. ${describe(perfumes)}`}
        </p>
      </header>
      <ul className={styles.ledges} data-one={empty || (loading && total === undefined) || undefined}>
        {empty ? (
          <li className={styles.empty}>
            {signedOut
              ? <><p>Sign in to see your bottles.</p><Link href="/login?next=/account/shelf" className="button">Sign in</Link></>
              : <><p>Find a perfume you own and add it from its page.</p><Link href="/search" className="button">Find a perfume</Link></>}
          </li>
        ) : loading ? (
          Array.from({ length: total ?? ONE_LEDGE }, (_, i) => (
            <li key={i} aria-hidden>
              <span className={styles.bottle}><Standing /></span>
              <span className={styles.caption}><i className="ghost-line pulse" /><i className="ghost-line pulse" /></span>
            </li>
          ))
        ) : (
          sorted.map((p) => (
            <li key={p.slug}>
              <Link href={`/perfume/${p.slug}`}>
                <span className={styles.bottle}><Standing perfume={p} sizes="240px" /></span>
                <span className={styles.caption}><span className={styles.house}>{p.house.name}</span> <span className={styles.name}>{p.name}{p.concentration && twins.has(`${p.house.slug} ${p.name}`) && <span className={styles.strength}> {p.concentration}</span>}</span></span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
