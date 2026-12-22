import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { mix } from "@/design/field";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import type { Analysis } from "@/lib/shelf/analyse";
import styles from "./Coverage.module.css";

const Accord = ({ k }: { k: AccordKey }) => <Link href={`/search?accord=${k}`}>{accordLabel(k).toLowerCase()}</Link>;

/** What the collection hasn't got, each a link to perfumes that have it. */
export function Gaps({ missing, lightest }: Pick<Analysis, "missing" | "lightest">) {
  const some = missing.slice(0, 3);
  if (some.length) return <>Still to explore: {some.map((k, i) => <Fragment key={k}>{i > 0 && (i === some.length - 1 ? " and " : ", ")}<Accord k={k} /></Fragment>)}.</>;
  return lightest && <>A bit of everything. Lightest on <Accord k={lightest} />.</>;
}

/** Every accord and how many bottles have it, so what's missing shows as clearly as what's there. With no analysis yet, `places` rows hold the space. */
export function Coverage({ analysis, places }: { analysis: Analysis | null; places: number }) {
  const most = Math.max(1, ...(analysis?.accords.map((a) => a.count) ?? []));
  return (
    <section className={styles.coverage} aria-label="Scents in your collection">
      <h2 className={styles.title}>{analysis ? `${analysis.covered} of ${places} scents covered` : <i className="ghost-line pulse" />}</h2>
      <ul className={styles.bars} style={{ "--two": Math.ceil(places / 2), "--three": Math.ceil(places / 3) } as CSSProperties}>
        {analysis
          ? analysis.accords.map(({ key, count }) => (
            <li key={key} data-none={!count || undefined}>
              <span>{accordLabel(key)}</span><span className={styles.count}>{count}</span>
              <i className={styles.track}><i style={{ width: `${(count / most) * 100}%`, background: mix(accordColor(key), "#1d1c1a", 0.15) }} /></i>
            </li>
          ))
          : Array.from({ length: places }, (_, i) => <li key={i} aria-hidden><span>&nbsp;</span><i className={styles.track} /></li>)}
      </ul>
      <p className={styles.note}>Bottles with each scent among their three strongest.</p>
    </section>
  );
}
