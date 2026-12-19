import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import { mix } from "@/design/field";
import styles from "./AccordBars.module.css";

/** Accord strengths as soft bars, strongest first. Strength 0 to 100. */
export function AccordBars({ accords }: { accords: { key: AccordKey; strength: number }[] }) {
  return (
    <div className={styles.bars}>
      {accords.map(({ key, strength }) => (
        <div key={key} className={styles.bar}>
          <span>{accordLabel(key)}</span>
          <i style={{ ["--w" as string]: `${strength}%`, background: mix(accordColor(key), "#1d1c1a", 0.15) }} />
        </div>
      ))}
    </div>
  );
}
