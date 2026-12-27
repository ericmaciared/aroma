import Image from "next/image";
import type { CSSProperties } from "react";
import { accordColor, accordLabel } from "@/design/tokens";
import { mix } from "@/design/field";
import { Button } from "@/components/ui";
import type { Suggestion } from "@/lib/catalog";
import styles from "./Comparison.module.css";

/**
 * How a suggestion compares with the first perfume: the percentage, the difference in words, a bar per accord with a
 * mark where the first perfume stands, and the notes people are likely to know. `open` adds a button to its page.
 */
export function Comparison({ from, to, open }: { from: string; to: Suggestion; open?: () => void }) {
  return (
    <div className={styles.comparison}>
      <p className={styles.alike}><span data-count={to.alike}>{to.alike}</span>% alike</p>
      <p>{to.words}</p>
      <div className={styles.bars}>
        {to.shifts.map((s) => (
          <div key={s.key}>
            <span>{accordLabel(s.key)}</span>
            <i>
              <em style={{ "--from": s.from / 100, "--to": s.to / 100, background: mix(accordColor(s.key), "#1d1c1a", 0.15) } as CSSProperties} />
              <s style={{ left: `${s.from}%` }} />
            </i>
          </div>
        ))}
      </div>
      <p className={styles.key}><s aria-hidden />{from}</p>
      {to.notes.length > 0 && (
        <div className={styles.notes}>
          <b>Key notes</b>
          {to.notes.map((n, i) => (
            <span key={n.name} style={{ "--i": i } as CSSProperties}><Image src={n.art} alt="" width={28} height={28} unoptimized />{n.name}</span>
          ))}
        </div>
      )}
      {open && <Button href={`/perfume/${to.slug}`} onClick={open}>Open {to.name}</Button>}
    </div>
  );
}
