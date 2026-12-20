import Link from "next/link";
import type { ReactNode } from "react";
import { AccountGuess } from "./AccountGuess";
import { Wordmark } from "./Wordmark";
import styles from "./Nav.module.css";

/** Top bar: wordmark, main links and an account slot. Scrolls sideways on small phones rather than wrapping. */
export function Nav({ account }: { account?: ReactNode }) {
  return (
    <nav className={styles.nav} style={{ viewTransitionName: "site-nav" }}>
      <Link href="/" className={styles.home} aria-label="Aroma home"><Wordmark /></Link>
      <div className={styles.links}>
        <Link href="/map">Scent map</Link>
        <Link href="/notes/world">World</Link>
        <Link href="/search">Search</Link>
        {/* Fixed width, so the links don't shift when "Sign in" or "Account" arrives. */}
        <span className={styles.account}>{account}</span>
      </div>
    </nav>
  );
}

/** Holds the account link's place while the session is read, guessing from the session cookie once it can. */
export function NavPending() {
  return <AccountGuess placeholderClassName={styles.pending} />;
}

/** The account link once the server knows the session: Account when signed in, Sign in otherwise. */
export function NavAccount({ signedIn }: { signedIn: boolean }) {
  return signedIn ? <Link href="/account">Account</Link> : <Link href="/login">Sign in</Link>;
}
