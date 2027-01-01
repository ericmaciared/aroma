import Link from "next/link";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import { mix } from "@/design/field";
import styles from "./AccordBars.module.css";

type Props = { accords: { key: AccordKey; strength: number }[]; /** The notes behind each accord. With them, each bar gets its own line, and its name links to a search. */ because?: Partial<Record<AccordKey, string>> };

/** Accord strengths as soft bars, strongest first. Strength 0 to 100. */
export function AccordBars({ accords, because }: Props) {
  return (
    <div className={styles.bars} data-wide={because ? "" : undefined}>
      {accords.map(({ key, strength }) => (
        <div key={key} className={styles.bar}>
          {because ? <span className={styles.name}><Link href={`/search?accord=${key}`}>{accordLabel(key)}</Link> <span>{because[key]}</span></span> : <span>{accordLabel(key)}</span>}
          <i style={{ ["--w" as string]: `${strength}%`, background: mix(accordColor(key), "#1d1c1a", 0.15) }} />
        </div>
      ))}
    </div>
  );
}
