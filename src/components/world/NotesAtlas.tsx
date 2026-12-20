"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { geoDistance } from "d3-geo";
import { accordColor } from "@/design/tokens";
import type { AtlasChapter, GlobeNote } from "@/lib/catalog";
import { GlobeEngine, type Marker } from "./engine";
import { Finder } from "./Finder";
import { readColors } from "./theme";
import styles from "./NotesAtlas.module.css";

/*
 * The top of /notes: a short atlas of where perfume comes from. The globe stays pinned beside the text
 * and turns to each chapter as it scrolls into view; the page scrolls as a page, and the full-screen
 * globe at /notes/world is one click away for exploring freely.
 */

const HOME: [number, number] = [18, 24];
const RAD = Math.PI / 180;

export function NotesAtlas({ notes, chapters }: { notes: GlobeNote[]; chapters: AtlasChapter[] }) {
  const router = useRouter();
  const markers = useMemo<Marker[]>(() => notes.flatMap((n, ni) => n.places.map((p, pi) => ({
    note: ni, place: pi, at: p.at, label: n.name, sublabel: p.name === p.country ? p.country : `${p.name}, ${p.country}`,
    color: accordColor(n.accord), art: n.art, initial: n.name.charAt(0), harvest: new Set<number>(),
  }))), [notes]);
  const slugOf = useMemo(() => new Map(notes.map((n, i) => [n.slug, i])), [notes]);

  /** A chapter's notes, as markers near its region (so jasmine in Grasse doesn't light up for India). */
  const lit = useMemo(() => new Map(chapters.map((c) => {
    const reach = (75 / c.zoom) * RAD;
    const wanted = new Set(c.notes.map((n) => slugOf.get(n.slug)).filter((i) => i !== undefined));
    return [c.id, markers.flatMap((m, i) => (wanted.has(m.note) && geoDistance(m.at, c.at) < reach ? [i] : []))];
  })), [chapters, markers, slugOf]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<GlobeEngine | null>(null);
  const [active, setActive] = useState<string>("intro");

  useEffect(() => {
    const c = canvas.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const g = new GlobeEngine(c, markers, {
      select: (i) => { if (i !== null) router.push(`/notes/world?note=${notes[markers[i].note].slug}`); },
      hover: () => {},
    }, reduced, true);
    engine.current = g;
    const theme = () => g.setColors(readColors(c.parentElement!));
    theme();
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", theme);
    const ro = new ResizeObserver(([e]) => g.resize(e.contentRect.width, e.contentRect.height));
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => g.setVisible(e.isIntersecting));
    io.observe(c);
    return () => { g.destroy(); ro.disconnect(); io.disconnect(); scheme.removeEventListener("change", theme); engine.current = null; };
  }, [markers, notes, router]);

  // The chapter in the middle of the screen is the one the globe shows.
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-chapter]");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.getAttribute("data-chapter")!);
    }, { rootMargin: "-45% 0px -45% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const show = (id: string) => {
    const g = engine.current;
    if (!g) return;
    const c = chapters.find((x) => x.id === id);
    if (!c) { g.setHighlight(null); g.flyTo(HOME, 1); return; }
    g.setHighlight(c.lab ? [] : lit.get(c.id) ?? [], !!c.lab);
    g.flyTo(c.at, c.zoom);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => show(active), [active]);

  /** Hovering a note lights only its places in this chapter; leaving goes back to the whole chapter. */
  const only = (chapter: AtlasChapter, slug: string | null) => {
    const g = engine.current;
    if (!g || chapter.lab) return;
    const all = lit.get(chapter.id) ?? [];
    const n = slug === null ? undefined : slugOf.get(slug);
    g.setHighlight(n === undefined ? all : all.filter((i) => markers[i].note === n));
  };

  return (
    <section className={styles.atlas} aria-label="Where notes come from">
      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} role="img" aria-label="A globe of where perfume notes are grown, turning to each chapter as you read." />
        <Link href="/notes/world" className={styles.explore}>Explore the globe <span aria-hidden>↗</span></Link>
      </div>

      <div className={styles.text}>
        <header className={`${styles.chapter} ${styles.intro}`} data-chapter="intro">
          <p className="label mute"><Link href="/notes">Notes</Link> · Atlas</p>
          <h1 className={styles.hero}>Every note comes from <em>somewhere.</em></h1>
          <p className={styles.lead}>Bergamot from one stretch of Italian coast, rose from two valleys, vanilla pollinated by hand on islands in the Indian Ocean. Find a note, or scroll to travel.</p>
          <Finder notes={notes} className={styles.find} onNote={(i) => router.push(`/notes/world?note=${notes[i].slug}`)} onPerfume={(slug) => router.push(`/notes/world?perfume=${slug}`)} />
          <Link href="/notes" className={styles.skip}>Or see every note, A to Z →</Link>
        </header>

        {chapters.map((c, k) => (
          <article key={c.id} className={styles.chapter} data-chapter={c.id} data-active={active === c.id || undefined}>
            <p className={styles.kicker}><span className={styles.num}>{String(k + 1).padStart(2, "0")}</span> {c.kicker}</p>
            <h2 className={styles.title}>{c.title}</h2>
            <p className={styles.body}>{c.text}</p>
            <ul className={styles.notes} onMouseLeave={() => only(c, null)}>
              {c.notes.map((n) => (
                <li key={n.slug} style={{ ["--tint" as string]: accordColor(n.accord) } as CSSProperties}>
                  <Link href={`/note/${n.slug}`} onMouseEnter={() => only(c, n.slug)} onFocus={() => only(c, n.slug)}>
                    {n.art ? <Image src={n.art} alt="" width={36} height={36} /> : <span className={styles.dot} aria-hidden>{n.name.charAt(0)}</span>}
                    {n.name}
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        ))}

        <section className={`${styles.chapter} ${styles.outro}`} data-chapter="outro">
          <p className={styles.kicker}>Your bottle</p>
          <h2 className={styles.title}>Where does your perfume come from?</h2>
          <p className={styles.body}>Pick a perfume and watch its notes travel from their fields to the house that made it.</p>
          <Finder notes={notes} className={styles.find} placeholder="Find a perfume" onPerfume={(slug) => router.push(`/notes/world?perfume=${slug}`)} />
          <Link href="/notes" className={styles.skip}>Every note, A to Z →</Link>
        </section>
      </div>
    </section>
  );
}
