import Link from "next/link";
import { toggleOverlay } from "@/app/dev/actions";
import { catalogSource } from "@/lib/catalog";
import { devOverlayOn } from "@/lib/dev";
import styles from "./Dev.module.css";

/** A small fixed bar on every page while dev overlays are on: the data source, and a way back to /dev. */
export async function DevBar() {
  if (!(await devOverlayOn())) return null;
  const source = await catalogSource();
  return (
    <aside className={styles.bar} aria-label="Dev mode">
      <Link href="/dev" className={styles.barLink}>Dev</Link>
      <span className={styles.dot} data-tone={source === "supabase" ? "ok" : "warn"} aria-hidden />
      <span>{source === "supabase" ? "Supabase" : "Fixture"}</span>
      <form action={toggleOverlay}><button className={styles.barClose} aria-label="Hide dev overlays">×</button></form>
    </aside>
  );
}
