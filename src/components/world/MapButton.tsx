import Link from "next/link";
import styles from "./MapButton.module.css";

/** The floating switch between the notes list and the globe: "Map" on /notes, "List" on /notes/world. */
export function MapButton({ to }: { to: "map" | "list" }) {
  return to === "map"
    ? <Link href="/notes/world" className={styles.fab}><Globe />Map</Link>
    : <Link href="/notes" className={`${styles.fab} ${styles.corner}`}><Lines />List</Link>;
}

const Globe = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <circle cx="8" cy="8" r="6.5" /><ellipse cx="8" cy="8" rx="2.8" ry="6.5" /><path d="M1.5 8h13" />
  </svg>
);
const Lines = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
    <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
  </svg>
);
