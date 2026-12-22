"use client";
import { useMemo, useState } from "react";
import { Shelf } from "@/components/shelf";
import type { PerfumeCard } from "@/lib/catalog/types";
import styles from "./Sizes.module.css";

const SIZES = [0, 1, 3, 8, 24, 60, 300];
/** The samples were added one every other day before this. */
const LAST = Date.UTC(2026, 11, 20), TWO_DAYS = 2 * 86_400_000;

export function Sizes({ perfumes }: { perfumes: PerfumeCard[] }) {
  const [size, setSize] = useState(8);
  const sample = useMemo(() => perfumes.slice(0, size).map((p, i) => ({ ...p, at: LAST - i * TWO_DAYS })), [perfumes, size]);
  return (
    <main>
      <div className={styles.bar} role="group" aria-label="Collection size">
        <span className="mute">Sample collection</span>
        {SIZES.map((n) => <button key={n} type="button" aria-pressed={n === size} onClick={() => setSize(n)}>{n}</button>)}
      </div>
      <Shelf perfumes={sample} />
    </main>
  );
}
