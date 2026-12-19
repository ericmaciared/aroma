import { BottleCard, BottleCardSkeleton } from "@/components/ui";
import type { PerfumeCard } from "@/lib/catalog";
import styles from "./PerfumeGrid.module.css";

/** Perfume cards in a responsive grid. Each card morphs into its perfume page. */
export function PerfumeGrid({ perfumes, priority = 0 }: { perfumes: PerfumeCard[]; priority?: number }) {
  return (
    <div className={styles.grid}>
      {perfumes.map((p, i) => (
        <BottleCard key={p.slug} href={`/perfume/${p.slug}`} name={p.name} house={p.house.name} image={p.image}
          accords={p.accords} seed={p.slug} priority={i < priority} />
      ))}
    </div>
  );
}

/** The grid's placeholder while perfumes load. */
export function PerfumeGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={styles.grid} role="status" aria-label="Loading perfumes">
      {Array.from({ length: count }, (_, i) => <BottleCardSkeleton key={i} />)}
    </div>
  );
}
