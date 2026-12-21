"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { accordColor } from "@/design/tokens";
import type { GlobeNote } from "@/lib/catalog";
import { GlobeEngine, type Marker } from "./engine";
import { readColors } from "./theme";
import styles from "./NotesGlobe.module.css";

/** Where a catalogue note grows: the mapped note's slug and the place names it is pinned to. */
export type Origins = Record<string, [note: string, places: string[]]>;

type Shown = { name: string; where: string; href: string } | null;

/*
 * The globe beside the A to Z on /notes. It listens to the list rather than being wired into it:
 * hovering or focusing any note link inside [data-notes-list] turns the globe to where that note grows
 * and opens its places as paintings. A note with no origin (a synthetic, an accord) dims the globe.
 */
export function NotesGlobe({ notes, origins }: { notes: GlobeNote[]; origins: Origins }) {
  const router = useRouter();
  const markers = useMemo<Marker[]>(() => notes.flatMap((n, ni) => n.places.map((p, pi) => ({
    note: ni, place: pi, at: p.at, label: n.name, sublabel: p.name === p.country ? p.country : `${p.name}, ${p.country}`,
    color: accordColor(n.accord), art: n.art, initial: n.name.charAt(0), harvest: new Set<number>(),
  }))), [notes]);
  const byKey = useMemo(() => new Map(markers.map((m, i) => [`${notes[m.note].slug}@${notes[m.note].places[m.place].name}`, i])), [markers, notes]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<GlobeEngine | null>(null);
  const [shown, setShown] = useState<Shown>(null);

  useEffect(() => {
    const c = canvas.current!;
    const g = new GlobeEngine(c, markers, {
      select: (i) => { if (i !== null) router.push(`/note/${notes[markers[i].note].slug}`); },
      hover: () => {},
    }, matchMedia("(prefers-reduced-motion: reduce)").matches, true);
    engine.current = g;
    const theme = () => g.setColors(readColors(c.parentElement!));
    theme();
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", theme);
    const themeAttr = new MutationObserver(theme);
    themeAttr.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    g.release();
    const ro = new ResizeObserver(([e]) => g.resize(e.contentRect.width, e.contentRect.height));
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => g.setVisible(e.isIntersecting));
    io.observe(c);
    return () => { g.destroy(); ro.disconnect(); io.disconnect(); scheme.removeEventListener("change", theme); themeAttr.disconnect(); engine.current = null; };
  }, [markers, notes, router]);

  // Follow the list.
  useEffect(() => {
    let current = "", reset = 0;
    const show = (slug: string, name: string) => {
      clearTimeout(reset);
      if (slug === current) return;
      current = slug;
      const g = engine.current;
      if (!g) return;
      const o = origins[slug];
      const idx = o ? o[1].map((p) => byKey.get(`${o[0]}@${p}`)).filter((i): i is number => i !== undefined) : [];
      if (!idx.length) {
        g.setHighlight(null, true);
        setShown({ name, where: "Made in the lab, or a blend: it grows nowhere.", href: `/note/${slug}` });
        return;
      }
      const at = idx.map((i) => markers[i].at);
      const lon = at.reduce((s, p) => s + p[0], 0) / at.length, lat = at.reduce((s, p) => s + p[1], 0) / at.length;
      const far = Math.max(...at.map((p) => Math.hypot(p[0] - lon, p[1] - lat)));
      g.setHighlight(idx);
      g.flyTo([lon, lat], far > 60 ? 0.85 : far > 25 ? 1.1 : 1.4);
      const places = [...new Set(idx.map((i) => markers[i].sublabel))];
      setShown({ name, where: places.length > 3 ? `${places.slice(0, 3).join(" · ")} and ${places.length - 3} more` : places.join(" · "), href: `/note/${slug}` });
    };
    const clear = () => {
      clearTimeout(reset);
      reset = window.setTimeout(() => {
        current = "";
        engine.current?.setHighlight(null);
        engine.current?.release();
        setShown(null);
      }, 700);
    };
    const target = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("[data-notes-list] a[href^='/note/']");
      return a instanceof HTMLAnchorElement ? a : null;
    };
    const over = (e: Event) => {
      const a = target(e);
      if (a) show(a.pathname.slice("/note/".length), a.dataset.name ?? a.textContent ?? "");
      else if (current) clear();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    return () => { document.removeEventListener("pointerover", over); document.removeEventListener("focusin", over); clearTimeout(reset); };
  }, [origins, byKey, markers]);

  return (
    <>
      <aside className={styles.aside} aria-label="Where notes come from">
        <div className={styles.caption} aria-live="polite">
          {shown ? (
            <>
              <p className={styles.name}><Link href={shown.href}>{shown.name}</Link></p>
              <p className="small mute">{shown.where}</p>
            </>
          ) : (
            <>
              <p className={styles.name}>Every note comes from <em>somewhere.</em></p>
              <p className="small mute">Point at a note to see where it grows.</p>
            </>
          )}
          <Link href="/notes/world" className={`small ${styles.explore}`}>Explore the globe ↗</Link>
        </div>
        <div className={styles.stage}>
          <canvas ref={canvas} aria-hidden />
        </div>
      </aside>
      <Link href="/notes/world" className={styles.fab}>Map</Link>
    </>
  );
}
