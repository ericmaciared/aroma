import { BottleCard, BottleCardSkeleton } from "@/components/ui";
import type { PerfumeCard } from "@/lib/catalog";
import styles from "./PerfumeGrid.module.css";

/** Perfume cards in a responsive grid. Each card morphs into its perfume page. */
/** `editorial` makes the first perfume a large lead card on a fixed four-column grid. */
export function PerfumeGrid({ perfumes, priority = 0, editorial }: { perfumes: PerfumeCard[]; priority?: number; editorial?: boolean }) {
  return (
    <div className={`${styles.grid} ${editorial ? styles.editorial : ""}`}>
      {perfumes.map((p, i) => (
        <BottleCard key={p.slug} href={`/perfume/${p.slug}`} name={p.name} house={p.house.name} image={p.image}
          accords={p.accords} seed={p.slug} priority={i < priority}
          feature={editorial && i === 0} meta={p.year ? String(p.year) : undefined} reveal={i % 4} />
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
