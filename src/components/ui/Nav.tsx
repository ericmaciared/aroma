import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "./Wordmark";
import styles from "./Nav.module.css";

/** Top bar: wordmark, main links and an account slot. Scrolls sideways on small phones rather than wrapping. */
export function Nav({ account }: { account?: ReactNode }) {
  return (
    <nav className={styles.nav} style={{ viewTransitionName: "site-nav" }}>
      <Link href="/" className={styles.home} aria-label="Aroma home"><Wordmark /></Link>
      <div className={styles.links}>
        <Link href="/map">Scent map</Link>
        <Link href="/search">Search</Link>
        {account}
      </div>
    </nav>
  );
}

/** Holds the account link's place while the session is read. */
export function NavPending() {
  return <span className={styles.pending} aria-hidden>Account</span>;
}

/** The account link once the session is known: Account when signed in, Sign in otherwise. Fades in. */
export function NavAccount({ signedIn }: { signedIn: boolean }) {
  return signedIn ? <Link href="/account" className={styles.appear}>Account</Link> : <Link href="/login" className={styles.appear}>Sign in</Link>;
}
