"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { accordColor } from "@/design/tokens";
import type { GlobeNote } from "@/lib/catalog";
import { GlobeEngine, type Marker } from "./engine";
import { readColors } from "./theme";
import styles from "./AtlasBand.module.css";

/** A small band on /notes: a turning globe, and the way into the atlas and the full globe. */
export function AtlasBand({ notes }: { notes: GlobeNote[] }) {
  const markers = useMemo<Marker[]>(() => notes.flatMap((n, ni) => n.places.map((p, pi) => ({
    note: ni, place: pi, at: p.at, label: n.name, sublabel: p.name === p.country ? p.country : `${p.name}, ${p.country}`,
    color: accordColor(n.accord), art: n.art, initial: n.name.charAt(0), harvest: new Set<number>(),
  }))), [notes]);
  const places = markers.length;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!;
    const g = new GlobeEngine(c, markers, { select: () => {}, hover: () => {} }, matchMedia("(prefers-reduced-motion: reduce)").matches, true);
    g.setColors(readColors(c.parentElement!));
    g.release();
    const ro = new ResizeObserver(([e]) => g.resize(e.contentRect.width, e.contentRect.height));
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => g.setVisible(e.isIntersecting));
    io.observe(c);
    return () => { g.destroy(); ro.disconnect(); io.disconnect(); };
  }, [markers]);
  return (
    <section className={styles.band} aria-labelledby="atlas-band">
      <div className={styles.copy}>
        <p className="label mute">Atlas</p>
        <h2 id="atlas-band" className={styles.title}>Every note comes from <em>somewhere.</em></h2>
        <p className="mute">{notes.length} notes from {places} places: the citrus coast, the flower fields of Grasse, the vanilla islands, and the lab.</p>
        <div className={styles.links}>
          <Link href="/notes/atlas" className={styles.primary}>Read the atlas →</Link>
          <Link href="/notes/world">Explore the globe</Link>
        </div>
      </div>
      <Link href="/notes/atlas" className={styles.globe} aria-label="Read the atlas" tabIndex={-1}>
        <canvas ref={canvas} aria-hidden />
      </Link>
    </section>
  );
}
