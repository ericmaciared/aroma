"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Standing } from "@/components/shelf/Standing";
import type { Against } from "@/lib/catalog";
import type { PerfumeCard } from "@/lib/catalog/types";
import { insight } from "@/lib/shelf/insight";
import { useCollection } from "@/lib/shelf/store";
import styles from "./OnYourShelf.module.css";

/** What this perfume would bring to the person's own collection, with the bottles it's closest to beside it. */
export function OnYourShelf({ perfume }: { perfume: PerfumeCard }) {
  const { user, perfumes, waiting, error } = useCollection();
  const [found, setFound] = useState<{ key: string; against: Against | null } | null>(null);
  const owned = useMemo(() => perfumes.map((p) => p.slug), [perfumes]);
  const key = owned.join();
  const ready = !waiting && !error && !!user;

  useEffect(() => {
    if (!ready || !key) return;
    const stop = new AbortController();
    fetch("/api/shelf/compare", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: perfume.slug, owned: key.split(",") }), signal: stop.signal })
      .then((res) => { if (!res.ok) throw new Error(`/api/shelf/compare answered ${res.status}`); return res.json() as Promise<Against>; })
      .then((against) => setFound({ key, against }))
      .catch((e) => { if (!stop.signal.aborted) { console.error("Couldn't compare with the shelf:", e); setFound({ key, against: null }); } });
    return () => stop.abort();
  }, [ready, key, perfume.slug]);

  const against = found?.key === key ? found.against : undefined;
  // It's an extra: when it can't be worked out, the page goes on without it.
  if (error || (ready && key && against === null)) return null;

  const have = owned.includes(perfume.slug);
  const near = against?.closest.flatMap((c) => perfumes.find((p) => p.slug === c.slug) ?? []) ?? [];
  return (
    <section className={`on-wall ${styles.wall}`} aria-label="On your shelf">
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.words}>
          <p className="label">On your shelf</p>
          {user === null ? (
            <><p className={styles.line}>Tell us what you own, and we’ll say what this one would add to it.</p>
              <p><Link href={`/login?next=/perfume/${perfume.slug}`} className="button">Sign in</Link></p></>
          ) : ready && !key ? (
            <><p className={styles.line}>Your shelf is empty. Add a bottle you own, and we’ll compare this one with it.</p>
              <p><Link href="/search" className="button">Find a perfume</Link></p></>
          ) : against ? <p className={styles.line} aria-live="polite">{insight(perfume, perfumes, against)}</p>
            : <p className={styles.line} aria-busy="true"><i className="ghost-line pulse" /><i className="ghost-line pulse" /></p>}
        </div>
        <div className={styles.ledge} aria-hidden="true">
          {near.map((p) => <span key={p.slug} className={styles.bottle}><Standing perfume={p} sizes="200px" /></span>)}
          {near.length > 0 && !have && <i className={styles.gap} />}
          <span className={styles.bottle} data-new={!have || undefined}><Standing perfume={perfume} sizes="200px" /></span>
        </div>
      </div>
    </section>
  );
}
