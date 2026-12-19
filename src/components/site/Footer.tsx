import Link from "next/link";
import { Wordmark } from "@/components/ui";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Wordmark size={40} />
          <p className={styles.line}>Every perfume, <em>in one open room.</em></p>
        </div>
        <nav className={styles.links} aria-label="Footer">
          <Link href="/search">Search</Link>
          <Link href="/search?sort=newest">Newest</Link>
          <Link href="/login">Sign in</Link>
          <Link href="/design">Design system</Link>
        </nav>
      </div>
      <p className={`${styles.fine} small mute`}>Notes, accords and scores from Parfumo. Bottle images belong to their houses.</p>
    </footer>
  );
}
