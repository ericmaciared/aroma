"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { inWords } from "@/lib/shelf/analyse";
import { useCollection } from "@/lib/shelf/store";
import { ToPage } from "./ToPage";
import { Standing } from "./Standing";
import styles from "./ShelfPreview.module.css";

/** How many bottles the row holds. */
const FIT = 6;

const Section = ({ title, link, children }: { title: ReactNode; link?: ReactNode; children: ReactNode }) => (
  <section className={`on-wall ${styles.section}`} aria-labelledby="shelf-title">
    <header className={styles.head}><div><p className="label">Your shelf</p><h2 id="shelf-title">{title}</h2></div>{link}</header>
    {children}
  </section>
);

/** The shelf on the account page: what the whole collection smells of, over a lit row of the last bottles added. */
export function ShelfPreview() {
  const { perfumes, labels, waiting, error } = useCollection();
  if (waiting) return <ShelfPreviewGhost />;
  if (error && !perfumes.length) return <Section title="Out of reach"><p className="notice error" role="alert">{error}</p></Section>;
  if (!perfumes.length)
    return (
      <Section title={<>It starts with <em>one bottle.</em></>} link={<Link href="/search" className="button">Add your first bottle</Link>}>
        <ul className={styles.row} data-empty aria-hidden>{Array.from({ length: FIT }, (_, i) => <li key={i}><span className={styles.bottle}><Standing /></span></li>)}</ul>
      </Section>
    );
  const [taste, side] = (inWords(perfumes) || "The last ones in.").split(/(?<=,) /);
  return (
    <Section title={<>{taste} {side && <em>{side}</em>}</>} link={<Link href="/account/shelf">See all {labels?.length}</Link>}>
      <ul className={styles.row}>
        {perfumes.slice(0, FIT).map((p, i) => (
          <li key={p.slug} style={{ ["--i" as string]: i }}>
            <ToPage {...p}>
              <span className={styles.bottle}><Standing perfume={p} sizes="280px" /></span>
              <span className={styles.brand}>{p.house.name}</span>
              <span className={styles.name}>{p.name}</span>
            </ToPage>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** The same row with bottle shapes in the bottles' places, while the collection loads. */
export function ShelfPreviewGhost() {
  return (
    <Section title={<i className={`ghost-line pulse ${styles.ghostTitle}`} />}>
      <ul className={styles.row} aria-hidden>
        {Array.from({ length: FIT }, (_, i) => (
          <li key={i}><span className={styles.bottle}><Standing /></span><i className="ghost-line pulse" /><i className="ghost-line pulse" /></li>
        ))}
      </ul>
    </Section>
  );
}
