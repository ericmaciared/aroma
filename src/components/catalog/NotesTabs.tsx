import Link from "next/link";
import styles from "./NotesTabs.module.css";

/** The two views of /notes: the A to Z list, and the globe of where they grow. */
export function NotesTabs({ active }: { active: "list" | "world" }) {
  return (
    <nav className={styles.tabs} aria-label="Notes view">
      <Link href="/notes" aria-current={active === "list" ? "page" : undefined}>List</Link>
      <Link href="/notes/world" aria-current={active === "world" ? "page" : undefined}>World</Link>
    </nav>
  );
}
