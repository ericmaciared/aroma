import Link from "next/link";
import styles from "./MapButton.module.css";

/** The face of the Map / List switch; keyed so it swaps in with a small turn. */
export function FabFace({ to }: { to: "map" | "list" }) {
  return to === "map"
    ? <span key="map" className={styles.face}><Globe />Map</span>
    : <span key="list" className={styles.face}><Lines />List</span>;
}
export const fabClass = styles.fab;

/** The switch as a link: on /notes/world, back to the list. */
export function MapButton({ to }: { to: "map" | "list" }) {
  return <Link href={to === "map" ? "/notes?view=map" : "/notes"} className={styles.fab} data-notes-fab><FabFace to={to} /></Link>;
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
