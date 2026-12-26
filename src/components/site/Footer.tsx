import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/ui";
import { LANGUAGES, LEGAL_PAGES, legalHref } from "@/content/legal";
import { LEGAL } from "@/lib/legal";
import styles from "./Footer.module.css";

/** `account` is the session-aware link (Account or Sign in), streamed in like the nav's. */
export function Footer({ account }: { account?: ReactNode }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Wordmark size={40} />
          <p className={`${styles.line} rise`}>Every perfume, <em>in one open room.</em></p>
        </div>
        <nav className={styles.links} aria-label="Footer">
          <Link href="/search">Search</Link>
          <Link href="/search?sort=newest">Newest</Link>
          <Link href="/houses">Houses</Link>
          <Link href="/notes">Notes</Link>
          <Link href="/perfumers">Perfumers</Link>
          {account}
        </nav>
      </div>
      <div className={`${styles.fine} small mute`}>
        <p>Bottle images and perfume names belong to their houses.</p>
        {LEGAL.published && (
          <nav className={styles.legal} aria-label="Legal">
            {LEGAL_PAGES.map((p) => <Link key={p} href={legalHref(p)}>{LANGUAGES.en.pages[p].name}</Link>)}
          </nav>
        )}
      </div>
    </footer>
  );
}
