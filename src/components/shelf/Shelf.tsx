"use client";
import Image from "next/image";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { scentField } from "@/design/field";
import { accordColor } from "@/design/tokens";
import { BottleSilhouette } from "@/components/ui";
import { arrange, describe, rack, type Arrangement, type Group } from "@/lib/shelf/arrange";
import { useCollection } from "@/lib/shelf/store";
import type { ShelfPerfume } from "@/lib/shelf/types";
import { measureBottle, STANDARD_BOX, type Box } from "./measure";
import { Standing } from "./Standing";
import styles from "./Shelf.module.css";

const ARRANGEMENTS: [Arrangement, string][] = [["recent", "Newest"], ["scent", "Scent"], ["house", "House"]];
const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
/** Up to this many, each bottle stands large with its name. Past it, the shelf becomes a library: smaller, labelled and searchable. */
const WALL_MAX = 24;

const onResize = (f: () => void) => { window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); };
const useViewportHeight = () => useSyncExternalStore(onResize, () => window.innerHeight, () => 800);

/** An element's place inside the wall, kept up to date as either changes size. */
function useRackBox() {
  const wall = useRef<HTMLDivElement>(null), rackEl = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, left: 0, top: 0 });
  useEffect(() => {
    const el = rackEl.current, outer = wall.current;
    if (!el || !outer) return;
    const watch = new ResizeObserver(() => {
      const next = { width: el.clientWidth, left: el.offsetLeft, top: el.offsetTop };
      setBox((b) => (b.width === next.width && b.left === next.left && b.top === next.top ? b : next));
    });
    watch.observe(el);
    watch.observe(outer);
    return () => watch.disconnect();
  }, []);
  return { wall, rackEl, box };
}

const slugAt = (e: { target: EventTarget }) => (e.target as Element).closest<HTMLElement>("[data-slug]")?.dataset.slug ?? null;

/** Pointing at or focusing a bottle picks it. On touch the first tap picks it and the second opens it. Arrow keys move between bottles. */
function usePick(area: RefObject<HTMLElement | null>, slugs: string[]) {
  const [picked, setPicked] = useState<string | null>(null);
  const touch = useRef(false);
  const visible = (e: FocusEvent) => (e.target as Element).matches(":focus-visible");
  return {
    picked, clear: () => setPicked(null),
    on: {
      onPointerOver: (e: PointerEvent) => { if (e.pointerType === "mouse") { const s = slugAt(e); if (s) setPicked(s); } },
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") setPicked(null); },
      onPointerDown: (e: PointerEvent) => { touch.current = e.pointerType !== "mouse"; },
      onFocus: (e: FocusEvent) => { if (visible(e)) setPicked(slugAt(e)); },
      onBlur: (e: FocusEvent) => { if (visible(e) && !e.currentTarget.contains(e.relatedTarget as Node | null)) setPicked(null); },
      onClickCapture: (e: MouseEvent) => {
        if (!touch.current) return;
        touch.current = false; // A click from the keyboard comes with no pointer before it.
        const slug = slugAt(e);
        if (slug !== picked) { e.preventDefault(); e.stopPropagation(); setPicked(slug); }
      },
      onKeyDown: (e: KeyboardEvent) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, slug = slugAt(e);
        const to = step && slug ? slugs[slugs.indexOf(slug) + step] : undefined;
        if (!to) return;
        e.preventDefault();
        area.current?.querySelector<HTMLElement>(`[data-slug="${to}"]`)?.focus();
      },
    },
  };
}

/** The signed-in person's own shelf. */
export function MyShelf() {
  const { user, perfumes, waiting, error } = useCollection();
  return (
    <>
      {error && <p className={`notice error ${styles.error}`} role="alert">{error}</p>}
      <Shelf perfumes={perfumes} waiting={waiting} signedOut={user === null} />
    </>
  );
}

type ShelfProps = { perfumes: ShelfPerfume[]; waiting?: boolean; signedOut?: boolean };

/** A collection, drawn for its size: a lit wall of large bottles for a few, a labelled library for many. */
export function Shelf({ perfumes, waiting = false, signedOut = false }: ShelfProps) {
  const many = perfumes.length > WALL_MAX;
  const [chosen, setBy] = useState<Arrangement | null>(null);
  const by = chosen ?? (many ? "scent" : "recent");
  const groups = useMemo(() => arrange(perfumes, by), [perfumes, by]);
  const line = waiting ? "\u00a0" : perfumes.length ? `${NUMBER[perfumes.length] ?? perfumes.length} ${perfumes.length === 1 ? "bottle" : "bottles"}. ${describe(perfumes)}` : "Nothing on it yet.";
  const selector = perfumes.length > 1 && (
    <div className={styles.arrange} role="group" aria-label="Arrange by">
      {ARRANGEMENTS.map(([k, label]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)}>{label}</button>)}
    </div>
  );
  return many
    ? <Library groups={groups} by={by} line={line} selector={selector} />
    : <Wall groups={groups} line={line} selector={selector} waiting={waiting} signedOut={signedOut} />;
}

/** The title, or the picked bottle in its place. It keeps one height whatever the name's length, so the bottles under it never move. */
function Say({ line, current }: { line: string; current?: ShelfPerfume }) {
  return (
    <div className={styles.say}>
      {current ? (
        <>
          <p className={styles.big} style={{ "--chars": current.name.length } as CSSProperties}>{current.name}</p>
          <p className={styles.line}>{[current.house.name, current.year].filter(Boolean).join(", ")}</p>
        </>
      ) : (
        <>
          <h1 className={styles.big}>Your <em>shelf</em></h1>
          <p className={styles.line}>{line}</p>
        </>
      )}
    </div>
  );
}

type ViewProps = { groups: Group[]; line: string; selector: ReactNode };

/** A few bottles: each casts its scent's colour behind it, and the one you point at lights the whole room. */
function Wall({ groups, line, selector, waiting, signedOut }: ViewProps & { waiting: boolean; signedOut: boolean }) {
  const { wall, rackEl, box } = useRackBox();
  const viewport = useViewportHeight();
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const list = useMemo(() => groups.flatMap((g) => g.perfumes), [groups]);
  const slugs = useMemo(() => list.map((p) => p.slug), [list]);
  const { picked, on } = usePick(rackEl, slugs);
  const measured = useCallback((slug: string, b: Box) => setBoxes((all) => (all[slug] ? all : { ...all, [slug]: b })), []);
  // Bottles come in together once they've been measured. A slow image doesn't hold up the rest for long.
  const placed = !waiting && list.length > 0 && box.width > 0;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!placed) return;
    const id = setTimeout(() => setLate(true), 1500);
    return () => clearTimeout(id);
  }, [placed]);
  const settled = placed && (late || list.every((p) => !p.image || boxes[p.slug]));
  // They glide to new places only after arriving, so they don't slide in from where they were guessed to be.
  const [arrived, setArrived] = useState(false);

  const plan = useMemo(() => {
    const r = rack(list.map((p) => { const b = boxes[p.slug] ?? STANDARD_BOX; return (b.w / b.h) * 0.8; }), box.width, viewport);
    return { ...r, at: Object.fromEntries(list.map((p, i) => [p.slug, r.slots[i]])) };
  }, [list, boxes, box.width, viewport]);

  const current = list.find((p) => p.slug === picked);
  const lit = current?.accords.length ? scentField({ accords: current.accords, seed: current.slug }) : null;
  const entry = current ?? list[0];
  // In the document the bottles keep one order, so moving one never restarts another's motion; arrow keys follow what's on screen.
  const bottles = useMemo(() => [...list].sort((a, b) => a.slug.localeCompare(b.slug)), [list]);
  return (
    <div ref={wall} className={styles.wall}>
      <div className={styles.glows} aria-hidden>
        {placed && bottles.map((p) => {
          const s = plan.at[p.slug], c = p.accords[0] ? accordColor(p.accords[0].key) : "transparent", h = plan.bottle;
          return <i key={p.slug} style={{ width: h * 2.2, height: h * 2.9, background: `radial-gradient(closest-side, ${c}, color-mix(in srgb, ${c} 70%, transparent) 38%, transparent)`, transform: `translate(${box.left + s.x + s.w / 2 - h * 1.1}px, ${box.top + s.y - h * 0.95}px)` }} />;
        })}
      </div>
      <div className={styles.mood} data-on={!!lit || undefined} style={lit ? { background: lit } : undefined} aria-hidden />

      <header className={styles.head}><Say line={line} current={current} />{selector}</header>

      <div ref={rackEl} className={styles.rack} style={list.length ? { height: plan.height } : undefined} {...on}
        data-settled={settled || undefined} data-arrived={(settled && arrived) || undefined} data-dim={!!current || undefined} onAnimationEnd={() => setArrived(true)}
      >
        {(list.length ? plan.ledges : [null]).map((y, i) => <hr key={i} className={styles.ledge} style={y === null ? { bottom: 0 } : { top: y - 1 }} />)}
        {bottles.map((p) => {
          const s = plan.at[p.slug];
          return <Bottle key={p.slug} perfume={p} box={boxes[p.slug]} x={s.x} y={s.y} width={s.w} cell={s.cell} height={plan.bottle} hot={p.slug === picked} stop={p.slug === entry?.slug} onMeasured={measured} />;
        })}
        {(waiting || (list.length > 0 && !settled)) && (
          <div className={styles.ghosts}>{[0, 1, 2, 3, 4].map((i) => <span key={i}><BottleSilhouette variant="ghost" /></span>)}</div>
        )}
        {!waiting && !list.length && (
          <div className={styles.empty}>
            {signedOut
              ? <><p>Sign in to see your bottles.</p><Link href="/login?next=/account/shelf" className="button">Sign in</Link></>
              : <><p>Find a perfume you own and add it from its page. It lands here, and the room takes its colour.</p><Link href="/search" className="button">Find a perfume</Link></>}
          </div>
        )}
      </div>
    </div>
  );
}

type BottleProps = {
  perfume: ShelfPerfume; box: Box | undefined; x: number; y: number; width: number; cell: number; height: number;
  hot: boolean; stop: boolean; onMeasured: (slug: string, box: Box) => void;
};

/** One bottle on the wall. Its image has a margin around it, so it's placed by where the bottle itself starts and ends. */
const Bottle = memo(function Bottle({ perfume: p, box, x, y, width, cell, height, hot, stop, onMeasured }: BottleProps) {
  const b = box ?? STANDARD_BOX, frame = height / b.h;
  return (
    <Link href={`/perfume/${p.slug}`} data-slug={p.slug} tabIndex={stop ? 0 : -1} aria-label={`${p.name} by ${p.house.name}`}
      className={styles.bottle} data-shown={!!box || !p.image || undefined} data-hot={hot || undefined} style={{ width, height, transform: `translate(${x}px, ${y}px)` }}>
      <span className={styles.lift}>
        <span className={styles.frame} style={{ width: frame * 0.8, height: frame, left: -b.x * frame * 0.8, top: -b.y * frame }}>
          {p.image
            ? <Image src={p.image} alt="" width={720} height={900} sizes="360px" loading="eager"
                onLoad={(e) => onMeasured(p.slug, measureBottle(e.currentTarget))} onError={() => onMeasured(p.slug, STANDARD_BOX)} />
            : <BottleSilhouette variant="empty" initial={p.house.name.charAt(0)} />}
        </span>
      </span>
      <span className={styles.name} style={{ width: cell }}><span>{p.name}</span></span>
    </Link>
  );
});

const matches = (p: ShelfPerfume, words: string[]) => { const text = `${p.name} ${p.house.name}`.toLowerCase(); return words.every((w) => text.includes(w)); };

/** Hundreds of bottles: small and close together on labelled ledges, with a way to find one. */
function Library({ groups, by, line, selector }: ViewProps & { by: Arrangement }) {
  const { wall, rackEl, box } = useRackBox();
  const [find, setFind] = useState("");
  const total = groups.reduce((n, g) => n + g.perfumes.length, 0);
  const shown = useMemo(() => {
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? groups.map((g) => ({ ...g, perfumes: g.perfumes.filter((p) => matches(p, words)) })).filter((g) => g.perfumes.length) : groups;
  }, [groups, find]);
  const list = useMemo(() => shown.flatMap((g) => g.perfumes.map((p, i) => ({ p, group: g, index: i }))), [shown]);
  const slugs = useMemo(() => list.map((x) => x.p.slug), [list]);
  const { picked, clear, on } = usePick(rackEl, slugs);

  // Bottles shrink a little as the collection grows, so hundreds stay a few screens tall.
  const phone = box.width < 640, bottle = phone ? (total > 100 ? 78 : 104) : total > 200 ? 112 : total > 80 ? 128 : 150;
  const cols = Math.max(1, Math.floor(box.width / (bottle * 0.74)));
  const entry = picked && slugs.includes(picked) ? picked : slugs[0];
  const query = find.trim();
  return (
    <div ref={wall} className={styles.wall}>
      <header className={styles.head}>
        <Say line={line} />
        <div className={styles.tools}>
          <input type="search" value={find} onChange={(e) => { setFind(e.target.value); clear(); }} placeholder="Find a bottle or house" aria-label="Find in your collection" autoComplete="off" />
          {selector}
        </div>
      </header>
      <p className="sr-only" role="status">{query && `${list.length} found`}</p>
      <div ref={rackEl} className={styles.library} style={{ "--bottle": `${bottle}px`, "--cols": cols } as CSSProperties} {...on}>
        {box.width > 0 && list.length > 0 && (
          <ul key={by} className={styles.grid}>
            {list.map(({ p, group, index }, i) => {
              // A label sits under a group's first bottle and again where it carries on to a new ledge, as wide as its bottles there.
              const col = i % cols, labelled = index === 0 || col === 0;
              return (
                <Small key={p.slug} perfume={p} hot={p.slug === picked} stop={p.slug === entry} right={col >= cols / 2}
                  tag={labelled ? group.label : undefined} count={index ? 0 : group.perfumes.length} span={labelled ? Math.min(group.perfumes.length - index, cols - col) : 0} />
              );
            })}
          </ul>
        )}
        {query && !list.length && (
          <div className={styles.empty}>
            <p>Nothing called &ldquo;{query}&rdquo; in your collection.</p>
            <Link href={`/search?${new URLSearchParams({ q: query })}`} className="button">Look in all perfumes</Link>
          </div>
        )}
      </div>
    </div>
  );
}

type SmallProps = { perfume: ShelfPerfume; hot: boolean; stop: boolean; right: boolean; tag?: string; count: number; span: number };

const Small = memo(function Small({ perfume: p, hot, stop, right, tag, count, span }: SmallProps) {
  return (
    <li data-hot={hot || undefined}>
      <Link href={`/perfume/${p.slug}`} data-slug={p.slug} tabIndex={stop ? 0 : -1} aria-label={`${p.name} by ${p.house.name}`}><Standing perfume={p} sizes="180px" /></Link>
      {tag && <p className={styles.tag} data-more={!count || undefined} style={{ width: `${span * 100}%` }}><span>{tag}</span>{count > 1 && span > 1 && <span className={styles.count}>{count}</span>}</p>}
      {hot && <span className={styles.tip} data-right={right || undefined} aria-hidden><b>{p.name}</b>{p.house.name}</span>}
    </li>
  );
});

