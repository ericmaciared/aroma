"use client";
import Link from "next/link";
import { Fragment, useId, useState } from "react";
import { mix } from "@/design/field";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import type { Analysis } from "@/lib/shelf/analyse";
import styles from "./Profile.module.css";

/** The accord's colour, deep enough to show on the wall. */
const tone = (k: AccordKey) => mix(accordColor(k), "#1d1c1a", 0.15);

/**
 * What the collection smells of. Closed, it's one line and a dot for every scent, filled for the ones it has.
 * Opened, it counts the bottles for each. With no analysis yet, `places` dots hold the space.
 */
export function Profile({ analysis, places }: { analysis: Analysis | null; places: number }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className={styles.profile} aria-label="What your collection smells of">
      <h2>
        <button type="button" className={styles.summary} aria-expanded={open} aria-controls={id} disabled={!analysis} onClick={() => setOpen(!open)}>
          <span className={styles.line}>{analysis ? analysis.line || "No scents known yet." : <i className="ghost-line pulse" />}</span>
          <span className={styles.dots} aria-hidden>
            {analysis
              ? analysis.accords.map(({ key, count }) => <i key={key} style={count ? { background: tone(key), borderColor: "transparent" } : undefined} />)
              : Array.from({ length: places }, (_, i) => <i key={i} />)}
          </span>
          <span className={styles.covered}>{analysis ? `${analysis.covered} of ${places} scents` : "\u00a0"}</span>
          <svg className={styles.sign} viewBox="0 0 20 20" aria-hidden><path d="M4 10h12" /><path d="M10 4v12" /></svg>
        </button>
      </h2>
      <div id={id} className={styles.more} data-open={open || undefined} inert={!open}>
        <div>{analysis && <Details analysis={analysis} />}</div>
      </div>
    </section>
  );
}

function Details({ analysis: { accords, missing, lightest } }: { analysis: Analysis }) {
  const most = Math.max(1, ...accords.map((a) => a.count)), some = missing.slice(0, 3);
  return (
    <div className={styles.details}>
      <ul className={styles.bars}>
        {accords.map(({ key, count }) => (
          <li key={key} data-none={!count || undefined}>
            <span>{accordLabel(key)}</span><span className={styles.count}>{count}</span>
            <i className={styles.track}><i style={{ width: `${(count / most) * 100}%`, background: tone(key) }} /></i>
          </li>
        ))}
      </ul>
      <p className={styles.gaps}>
        <span>{some.length > 0 ? <>Still to explore: {some.map((k, i) => <Fragment key={k}>{i > 0 && (i === some.length - 1 ? " and " : ", ")}<Accord k={k} /></Fragment>)}.</>
          : lightest && <>A bit of everything. Lightest on <Accord k={lightest} />.</>}</span>
        <span className={styles.note}>Bottles with each scent among their three strongest.</span>
      </p>
    </div>
  );
}

const Accord = ({ k }: { k: AccordKey }) => <Link href={`/search?accord=${k}`}>{accordLabel(k).toLowerCase()}</Link>;
