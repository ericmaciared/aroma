"use client";
import { useMemo, useState } from "react";
import { Shelf } from "@/components/shelf";
import type { PerfumeCard } from "@/lib/catalog/types";
import type { Catalogue } from "@/lib/shelf/analyse";
import styles from "./Sizes.module.css";

const SIZES = [0, 1, 8, 40, 300];

export function Sizes({ perfumes, catalogue }: { perfumes: PerfumeCard[]; catalogue: Catalogue }) {
  const [size, setSize] = useState(8);
  const [loading, setLoading] = useState(false);
  const sample = useMemo(() => perfumes.slice(0, size), [perfumes, size]);
  const houses = useMemo(() => sample.map((p) => p.house.name), [sample]);
  return (
    <main>
      <div className={styles.bar} role="group" aria-label="Sample collection">
        <span className="mute">Bottles</span>
        {SIZES.map((n) => <button key={n} type="button" aria-pressed={n === size} onClick={() => setSize(n)}>{n}</button>)}
        <button type="button" aria-pressed={loading} onClick={() => setLoading(!loading)}>Loading</button>
      </div>
      <Shelf perfumes={sample} catalogue={catalogue} loading={loading} houses={houses} />
    </main>
  );
}
