"use client";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { hasSessionCookie } from "@/components/ui/AccountGuess";
import { hasLocalShelf, setShelfUser, useShelf, withStatus } from "@/lib/shelf/store";
import styles from "./ShelfLink.module.css";

const SignIn = () => <Link href="/login">Sign in</Link>;

/**
 * The nav's last link: the shelf and how many bottles are on it, or Sign in for a visitor who hasn't saved anything.
 * It also hands the session the server read to the shelf store, so every page loads the right shelf.
 */
export function ShelfLink({ user }: { user: string | null }) {
  const { ready, items, loved } = useShelf();
  useEffect(() => { void setShelfUser(user); }, [user]);
  const saved = Object.keys(items).length + loved.length;
  if (!user && !(ready && saved)) return <SignIn />;
  const bottles = withStatus(items, "have").length;
  return (
    <Link href="/shelf" className={styles.link} data-shelf-link aria-label={ready ? `Your shelf, ${bottles} ${bottles === 1 ? "bottle" : "bottles"}` : "Your shelf"}>
      Shelf<span className={styles.count} data-ready={ready || undefined} data-shelf-count>{ready ? bottles : ""}</span>
    </Link>
  );
}

const noop = () => () => {};
const guess = () => hasSessionCookie() || hasLocalShelf();

/** Stands in for the link while the server checks the session, guessing from what this browser holds. */
export function ShelfGuess() {
  const shelf = useSyncExternalStore(noop, guess, () => null);
  if (shelf === null) return <span aria-hidden />;
  return shelf ? <Link href="/shelf" className={styles.link}>Shelf<span className={styles.count} /></Link> : <SignIn />;
}
