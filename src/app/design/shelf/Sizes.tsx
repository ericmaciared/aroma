"use client";
import { useMemo, useState } from "react";
import { Shelf } from "@/components/shelf";
import type { PerfumeCard } from "@/lib/catalog/types";
import styles from "./Sizes.module.css";

const SIZES = [0, 1, 8, 40, 300];

export function Sizes({ perfumes }: { perfumes: PerfumeCard[] }) {
  const [size, setSize] = useState(8);
  const [loading, setLoading] = useState(false);
  const sample = useMemo(() => perfumes.slice(0, size), [perfumes, size]);
  return (
    <main>
      <div className={styles.bar} role="group" aria-label="Sample collection">
        <span className="mute">Bottles</span>
        {SIZES.map((n) => <button key={n} type="button" aria-pressed={n === size} onClick={() => setSize(n)}>{n}</button>)}
        <button type="button" aria-pressed={loading} onClick={() => setLoading(!loading)}>Loading</button>
      </div>
      <Shelf perfumes={sample} loading={loading} total={size} />
    </main>
  );
}
