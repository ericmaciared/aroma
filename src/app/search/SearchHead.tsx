"use client";
import { useSearchParams } from "next/navigation";
import { SearchField } from "@/components/ui";
import styles from "./search.module.css";

/**
 * The top of the search page while results load, read from the URL on the client so it matches what
 * the page is about to show: a house's name, the words searched, or "Search". Without this the
 * placeholder said "Search" with an empty box, then switched once the server answered.
 */
export function SearchHead({ houses }: { houses: { slug: string; name: string }[] }) {
  const params = useSearchParams();
  const get = (k: string) => params.get(k)?.trim() || undefined;
  const q = get("q")?.slice(0, 100);
  const house = houses.find((h) => h.slug === get("house"));
  const title = house && !q && !get("accord") ? house.name : q ? `“${q}”` : "Search";
  return (
    <>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.form}><SearchField key={q ?? ""} defaultValue={q} /><GhostFilters /></div>
    </>
  );
}

/** Used until the URL can be read: a ghost title in place of a guess. */
export function SearchHeadGhost() {
  return (
    <>
      <i className={`${styles.title} ${styles.ghostTitle} pulse`} />
      <div className={styles.form}><SearchField /><GhostFilters /></div>
    </>
  );
}

function GhostFilters() {
  return <div className={styles.filters}>{[0, 1, 2].map((i) => <i key={i} className={`${styles.ghostSelect} pulse`} />)}</div>;
}
