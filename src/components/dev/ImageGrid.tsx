"use client";
import Link from "next/link";
import { useState } from "react";
import { ReportForm } from "./ReportForm";
import styles from "./Dev.module.css";

export type ImageTile = {
  subject: "bottle" | "note";
  slug: string;
  title: string;
  subtitle: string;
  href: string | null;
  image: string | null;
  /** Shown behind a missing image: an accord colour variable, say. */
  swatch?: string;
  reports: number;
};

/**
 * A grid of bottle or note images for the dev dashboard. Missing images are flagged from the
 * data, broken ones as the browser fails to load them. Each tile can be reported.
 */
export function ImageGrid({ tiles, problemsFirst = false }: { tiles: ImageTile[]; problemsFirst?: boolean }) {
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [onlyProblems, setOnlyProblems] = useState(problemsFirst);
  const missing = tiles.filter((t) => !t.image).length;
  const reported = tiles.filter((t) => t.reports > 0).length;
  const problem = (t: ImageTile) => !t.image || broken.has(t.slug) || t.reports > 0;
  const shown = onlyProblems ? tiles.filter(problem) : tiles;

  return (
    <>
      <div className={styles.toolbar}>
        <span className={styles.count} data-tone={missing ? "warn" : "ok"}>{missing} missing</span>
        <span className={styles.count} data-tone={broken.size ? "bad" : "ok"}>{broken.size} broken</span>
        <span className={styles.count} data-tone={reported ? "warn" : "ok"}>{reported} reported</span>
        <label className={styles.check}>
          <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} /> Only problems
        </label>
      </div>
      <p className="small mute">Broken counts images that failed to load in this browser; scroll through to check them all.</p>
      <ul className={styles.tiles}>
        {shown.map((t) => {
          const isBroken = broken.has(t.slug);
          return (
            <li key={t.slug} className={styles.tile} data-problem={problem(t) || undefined}>
              <div className={styles.frame} style={t.swatch ? { background: t.swatch } : undefined}>
                {t.image && !isBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element -- plain img so a failed load is seen as it is
                  <img src={t.image} alt="" loading="lazy" onError={() => setBroken((b) => new Set(b).add(t.slug))} />
                ) : (
                  <span className={styles.missing}>{isBroken ? "Broken" : "No image"}</span>
                )}
                {t.reports > 0 && <span className={styles.flag}>{t.reports} open</span>}
              </div>
              <div className={styles.tileText}>
                {t.href ? <Link href={t.href}>{t.title}</Link> : <span>{t.title}</span>}
                <span className="mute">{t.subtitle}</span>
              </div>
              <ReportForm subject={t.subject} slug={t.slug} imageUrl={t.image} broken={isBroken || !t.image} />
            </li>
          );
        })}
      </ul>
      {!shown.length && <p className="mute">Nothing to show.</p>}
    </>
  );
}
