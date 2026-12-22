"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** Supabase keeps the session in a cookie named sb-<project>-auth-token (split into .0, .1… when long). */
export const hasSessionCookie = () => /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);

/**
 * Stands in for the account link while the server checks the session, which can take a moment.
 * Once the page is running it guesses from the session cookie, so a signed-in person sees "Account"
 * at once; the server's answer then confirms it. Before that (in the HTML) it only holds the space.
 */
export function AccountGuess({ placeholderClassName }: { placeholderClassName?: string }) {
  const signedIn = useSyncExternalStore(noop, hasSessionCookie, () => null);
  if (signedIn === null) return <span className={placeholderClassName} style={{ visibility: "hidden" }} aria-hidden>Account</span>;
  return signedIn ? <Link href="/account">Account</Link> : <Link href="/login">Sign in</Link>;
}
