import { accordColor } from "@/design/tokens";
import { BottleImage, BottleSilhouette } from "@/components/ui";
import type { PerfumeCard } from "@/lib/catalog/types";
import styles from "./Standing.module.css";

/**
 * A bottle standing on the bottom edge of its box, lit from behind by its main scent. The box needs a position,
 * a height and `--bottle`, the same height. Every cut-out stands at the same place in its frame, so nothing is measured.
 * With no perfume it's the bottle shape that holds the place while the collection loads.
 */
export function Standing({ perfume: p, sizes }: { perfume?: PerfumeCard; sizes?: string }) {
  return (
    <span className={styles.standing} aria-hidden>
      {p?.accords[0] && <i className={styles.glow} style={{ color: accordColor(p.accords[0].key) }} data-glow />}
      <span className={styles.frame} data-frame>
        {p ? <BottleImage src={p.image} initial={p.house.name.charAt(0)} alt="" width={720} height={900} sizes={sizes} /> : <BottleSilhouette variant="ghost" />}
      </span>
    </span>
  );
}
