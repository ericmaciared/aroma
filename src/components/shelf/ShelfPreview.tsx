"use client";
import Link from "next/link";
import { useCollection } from "@/lib/shelf/store";
import { Standing } from "./Standing";
import styles from "./ShelfPreview.module.css";

/** The shelf on the account page: the newest bottles on one lit ledge. It opens the whole shelf. */
export function ShelfPreview() {
  const { perfumes, total, waiting, error } = useCollection(5);
  if (waiting) return <ShelfPreviewGhost />;
  if (error && !perfumes.length) return <p className="notice error" role="alert">{error}</p>;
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

/** The card's shape while the collection loads. */
export const ShelfPreviewGhost = () => <i className={`${styles.card} pulse`} aria-hidden />;
