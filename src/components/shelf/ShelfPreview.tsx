"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCollection } from "@/lib/shelf/store";
import { Standing } from "./Standing";
import styles from "./ShelfPreview.module.css";

/** How many bottles the widest row holds. Narrower ones hide the last few. */
const FIT = 8;

const Section = ({ link, children }: { link?: ReactNode; children: ReactNode }) => (
  <section className={styles.section} aria-labelledby="shelf-title"><div className={styles.head}><h2 id="shelf-title">Shelf</h2>{link}</div>{children}</section>
);

/** The shelf on the account page: one lit row of the last bottles added, with a link to all of them. */
export function ShelfPreview() {
  const { perfumes, labels, waiting, error } = useCollection(FIT);
  if (waiting) return <ShelfPreviewGhost />;
  if (error && !perfumes.length) return <Section><p className="notice error" role="alert">{error}</p></Section>;
  if (!perfumes.length)
    return <Section><div className={styles.empty}><p>Keep the bottles you own in one place.</p><Link href="/search" className="button">Add your first bottle</Link></div></Section>;
  return (
    <Section link={<Link href="/account/shelf">See all {labels?.length}</Link>}>
      <ul className={styles.row}>
        {perfumes.map((p) => (
          <li key={p.slug}>
            <Link href={`/perfume/${p.slug}`}>
              <span className={styles.bottle}><Standing perfume={p} sizes="180px" /></span>
              <span className={styles.brand}>{p.house.name}</span>
              <span className={styles.name}>{p.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** The same row with bottle shapes in the bottles' places, while the collection loads. */
export function ShelfPreviewGhost() {
  return (
    <Section>
      <ul className={styles.row} aria-hidden>
        {Array.from({ length: FIT }, (_, i) => (
          <li key={i}><span className={styles.bottle}><Standing /></span><i className="ghost-line pulse" /><i className="ghost-line pulse" /></li>
        ))}
      </ul>
    </Section>
  );
}
