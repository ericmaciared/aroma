"use client";
import Link from "next/link";
import { useCollection } from "@/lib/shelf/store";
import { Standing } from "./Standing";
import styles from "./ShelfPreview.module.css";

/** How many bottles the card holds. */
const FIT = 5;

/** The shelf on the account page: the last few bottles added, on one lit ledge. It opens the whole shelf. */
export function ShelfPreview() {
  const { perfumes, labels, waiting, error } = useCollection(FIT);
  if (waiting) return <ShelfPreviewGhost />;
  if (error && !perfumes.length) return <p className="notice error" role="alert">{error}</p>;
  const total = labels?.length ?? 0;
  return (
    <Link href="/account/shelf" className={styles.card}>
      <span className={styles.head}><span className={styles.title}>Your <em>shelf</em></span><span>{total > perfumes.length ? `See all ${total}` : "Open"}</span></span>
      <span className={styles.ledge}>
        {perfumes.map((p) => <span key={p.slug} className={styles.slot}><Standing perfume={p} sizes="180px" /></span>)}
        {!perfumes.length && <span className={styles.empty}>Nothing on it yet. Add a perfume from its page.</span>}
      </span>
    </Link>
  );
}

/** The same card with bottle shapes in the bottles' places, while the collection loads. */
export function ShelfPreviewGhost() {
  return (
    <div className={styles.card} aria-hidden>
      <span className={styles.head}><span className={styles.title}>Your <em>shelf</em></span></span>
      <span className={styles.ledge}>{Array.from({ length: FIT }, (_, i) => <span key={i} className={styles.slot}><Standing /></span>)}</span>
    </div>
  );
}
