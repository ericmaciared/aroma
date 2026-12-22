"use client";
import Image from "next/image";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { scentField } from "@/design/field";
import { accordColor } from "@/design/tokens";
import { BottleImage, BottleSilhouette } from "@/components/ui";
import { arrange, describe, rack, type Arrangement } from "@/lib/shelf/arrange";
import { setStatus, useShelf, useShelfPerfumes, withStatus } from "@/lib/shelf/store";
import type { ShelfPerfume } from "@/lib/shelf/types";
import { measureBottle, STANDARD_BOX, type Box } from "./measure";
import styles from "./ShelfView.module.css";

const ARRANGEMENTS: [Arrangement, string][] = [["mine", "My order"], ["scent", "By scent"], ["house", "By house"]];
const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const ORDER = "aroma-shelf-order";

function readOrder(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(ORDER) ?? "[]");
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
  } catch { return []; }
}
function saveOrder(order: string[]) {
  try { localStorage.setItem(ORDER, JSON.stringify(order)); } catch { /* Storage is blocked: the order lasts until the page closes. */ }
}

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

export function ShelfView() {
  const { ready, user, items, loved, error } = useShelf();
  const slugs = useMemo(() => withStatus(items, "have"), [items]);
  const { perfumes: owned, loaded } = useShelfPerfumes(slugs);
  const waiting = !error && (!ready || !loaded);
  const some = Object.keys(items).length > 0;
  return (
    <main>
      <Wall owned={owned} loved={loved} waiting={waiting} />
      <div className={styles.below}>
        {error && <p className="notice error" role="alert">{error}</p>}
        {ready && user === null && some && (
          <p className="notice">This shelf only lives in this browser. <Link href="/login?next=/shelf">Sign in</Link> to keep it.</p>
        )}
        <Low title="Want" note="Faded until they're yours." slugs={withStatus(items, "want")} loved={loved} look="want" />
        <Low title="Tried" note="Everything you've smelled, the ones you loved first." slugs={withStatus(items, "tried").reverse()} loved={loved} look="tried" />
        <Low title="Finished" note="Bottles you've used up or passed on." slugs={withStatus(items, "had").reverse()} loved={loved} look="had" />
        {user && <p className="small"><Link href="/account" className="mute">Account settings</Link></p>}
      </div>
    </main>
  );
}

type Drag = { slug: string; x: number; y: number };

/** The lit wall: every bottle casts its scent's colour behind it, and the one you point at lights the whole room. */
function Wall({ owned, loved, waiting }: { owned: ShelfPerfume[]; loved: string[]; waiting: boolean }) {
  const { wall, rackEl, box } = useRackBox();
  const viewport = useViewportHeight();
  const [by, setBy] = useState<Arrangement>("mine");
  const [moved, setMoved] = useState<string[] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const press = useRef<{ slug: string; x: number; y: number; left: number; top: number; moving: boolean } | null>(null);
  const touch = useRef(false), skipClick = useRef(false);

  // The saved order is only read in the browser, after the shelf has loaded, so the server never renders with it.
  const order = useMemo(() => moved ?? (owned.length ? readOrder() : []), [moved, owned.length]);
  const list = useMemo(() => arrange(owned, by, order), [owned, by, order]);
  const measured = useCallback((slug: string, b: Box) => setBoxes((all) => (all[slug] ? all : { ...all, [slug]: b })), []);
  // Bottles come in together once they've been measured. A slow image doesn't hold up the rest for long.
  const placed = !waiting && owned.length > 0 && box.width > 0;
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

  const current = list.find((p) => p.slug === active);
  const lit = current?.accords.length ? scentField({ accords: current.accords, seed: current.slug }) : null;

  function reorder(slug: string, to: number) {
    const next = list.map((p) => p.slug).filter((s) => s !== slug);
    next.splice(to, 0, slug);
    setMoved(next);
    setBy("mine");
    saveOrder(next);
  }

  const slugAt = (e: { target: EventTarget }) => (e.target as Element).closest<HTMLElement>("[data-slug]")?.dataset.slug ?? null;
  function onPointerDown(e: PointerEvent) {
    touch.current = e.pointerType !== "mouse";
    skipClick.current = false;
    const slug = slugAt(e), slot = slug ? plan.at[slug] : null;
    if (slug && slot && !touch.current && e.button === 0) press.current = { slug, x: e.clientX, y: e.clientY, left: slot.x, top: slot.y, moving: false };
  }
  function onPointerMove(e: PointerEvent) {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moving) {
      if (Math.hypot(dx, dy) < 6) return;
      p.moving = true;
      rackEl.current?.setPointerCapture(e.pointerId);
    }
    setDrag({ slug: p.slug, x: p.left + dx, y: p.top + dy });
    const w = plan.at[p.slug].w, cx = p.left + dx + w / 2, cy = p.top + dy;
    let nearest = 0, best = Infinity;
    plan.slots.forEach((s, i) => { const d = Math.hypot(s.x + s.w / 2 - cx, (s.y - cy) * 2); if (d < best) { best = d; nearest = i; } });
    if (list[nearest].slug !== p.slug) reorder(p.slug, nearest);
  }
  function endPress() {
    skipClick.current = !!press.current?.moving;
    press.current = null;
    setDrag(null);
  }
  function onClick(e: MouseEvent) {
    const slug = slugAt(e);
    // A drag isn't a click, and the first tap on a phone lights the bottle; the second opens it.
    if (skipClick.current || (touch.current && slug !== active)) { e.preventDefault(); e.stopPropagation(); }
    if (touch.current && !skipClick.current) setActive(slug);
    skipClick.current = false;
  }
  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const slug = slugAt(e), at = list.findIndex((p) => p.slug === slug), to = at + step;
    if (!step || at < 0 || to < 0 || to >= list.length) return;
    e.preventDefault();
    if (e.shiftKey) reorder(list[at].slug, to);
    else rackEl.current?.querySelector<HTMLElement>(`[data-slug="${list[to].slug}"]`)?.focus();
  }

  const entry = current ?? list[0];
  // In the document the bottles keep one order, so moving one never restarts another's motion; arrow keys follow what's on screen.
  const bottles = useMemo(() => [...owned].sort((a, b) => a.slug.localeCompare(b.slug)), [owned]);
  const line = `${NUMBER[owned.length] ?? owned.length} ${owned.length === 1 ? "bottle" : "bottles"}. ${describe(owned)}`;
  return (
    <div ref={wall} className={styles.wall}>
      <div className={styles.glows} aria-hidden>
        {placed && bottles.map((p) => {
          const s = plan.at[p.slug], c = p.accords[0] ? accordColor(p.accords[0].key) : "transparent", h = plan.bottle;
          return <i key={p.slug} style={{ width: h * 2.2, height: h * 2.9, background: `radial-gradient(closest-side, ${c}, color-mix(in srgb, ${c} 70%, transparent) 38%, transparent)`, transform: `translate(${box.left + s.x + s.w / 2 - h * 1.1}px, ${box.top + s.y - h * 0.95}px)` }} />;
        })}
      </div>
      <div className={styles.mood} data-on={!!lit || undefined} style={lit ? { background: lit } : undefined} aria-hidden />

      <header className={styles.head}>
        <div className={styles.say}>
          {current ? (
            <>
              <p className={styles.big}>{current.name}</p>
              <p className={styles.line}>{[current.house.name, current.year].filter(Boolean).join(", ")}{loved.includes(current.slug) && ", one you love"}</p>
            </>
          ) : (
            <>
              <h1 className={styles.big}>Your <em>shelf</em></h1>
              <p className={styles.line}>{waiting ? "\u00a0" : owned.length ? line : "Nothing on it yet."}</p>
            </>
          )}
        </div>
        {owned.length > 1 && (
          <div className={styles.arrange} role="group" aria-label="Arrange the shelf">
            {ARRANGEMENTS.map(([k, label]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => { setBy(k); setActive(null); }}>{label}</button>)}
          </div>
        )}
      </header>

      <div
        ref={rackEl} className={styles.rack} style={owned.length ? { height: plan.height } : undefined}
        data-settled={settled || undefined} data-arrived={(settled && arrived) || undefined} data-dim={!!current || undefined}
        onPointerOver={(e) => { if (e.pointerType === "mouse" && !press.current?.moving) { const s = slugAt(e); if (s) setActive(s); } }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse" && !press.current?.moving) setActive(null); }}
        onFocus={(e) => { if ((e.target as Element).matches(":focus-visible")) setActive(slugAt(e)); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null) && (e.target as Element).matches(":focus-visible")) setActive(null); }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPress} onPointerCancel={endPress}
        onClickCapture={onClick} onKeyDown={onKeyDown} onDragStart={(e) => e.preventDefault()} onAnimationEnd={() => setArrived(true)}
      >
        {(owned.length ? plan.ledges : [null]).map((y, i) => <hr key={i} className={styles.ledge} style={y === null ? { bottom: 0 } : { top: y - 1 }} />)}
        {bottles.map((p) => {
          const s = plan.at[p.slug], held = drag?.slug === p.slug;
          return (
            <Bottle key={p.slug} perfume={p} box={boxes[p.slug]} x={held ? drag.x : s.x} y={held ? drag.y : s.y} width={s.w} height={plan.bottle}
              held={held} hot={p.slug === active} stop={p.slug === entry?.slug} onMeasured={measured} />
          );
        })}
        {(waiting || (owned.length > 0 && !settled)) && (
          <div className={styles.ghosts}>{[0, 1, 2, 3, 4].map((i) => <span key={i}><BottleSilhouette variant="ghost" /></span>)}</div>
        )}
        {!waiting && !owned.length && (
          <div className={styles.empty}>
            <p>Find a perfume you own and press <b>Have</b>. It lands here, and the room takes its colour.</p>
            <Link href="/search" className="button">Find a perfume</Link>
          </div>
        )}
      </div>
    </div>
  );
}

type BottleProps = {
  perfume: ShelfPerfume; box: Box | undefined; x: number; y: number; width: number; height: number;
  held: boolean; hot: boolean; stop: boolean; onMeasured: (slug: string, box: Box) => void;
};

/** One bottle on the wall. Its image has a margin around it, so it's placed by where the bottle itself starts and ends. */
const Bottle = memo(function Bottle({ perfume: p, box, x, y, width, height, held, hot, stop, onMeasured }: BottleProps) {
  const b = box ?? STANDARD_BOX, frame = height / b.h;
  return (
    <Link href={`/perfume/${p.slug}`} data-slug={p.slug} draggable={false} tabIndex={stop ? 0 : -1} aria-label={`${p.name} by ${p.house.name}`} aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight"
      className={styles.bottle} data-shown={!!box || !p.image || undefined} data-held={held || undefined} data-hot={hot || undefined} style={{ width, height, transform: `translate(${x}px, ${y}px)` }}>
      <span className={styles.lift}>
        <span className={styles.frame} style={{ width: frame * 0.8, height: frame, left: -b.x * frame * 0.8, top: -b.y * frame }}>
          {p.image
            ? <Image src={p.image} alt="" width={720} height={900} sizes="360px" loading="eager" draggable={false}
                onLoad={(e) => onMeasured(p.slug, measureBottle(e.currentTarget))} onError={() => onMeasured(p.slug, STANDARD_BOX)} />
            : <BottleSilhouette variant="empty" initial={p.house.name.charAt(0)} />}
        </span>
      </span>
    </Link>
  );
});

/** A quieter row under the wall. */
function Low({ title, note, slugs, loved, look }: { title: string; note: string; slugs: string[]; loved: string[]; look: "want" | "tried" | "had" }) {
  const { perfumes } = useShelfPerfumes(slugs);
  if (!slugs.length) return null;
  const list = look === "tried" ? [...perfumes].sort((a, b) => Number(loved.includes(b.slug)) - Number(loved.includes(a.slug))) : perfumes;
  return (
    <section>
      <h2>{title} <span className={styles.count}>{slugs.length}</span></h2>
      <p className="mute small">{note}</p>
      <ul className={styles.low} data-look={look}>
        {list.map((p) => (
          <li key={p.slug}>
            <Link href={`/perfume/${p.slug}`}>
              <span className={styles.stand}><span><BottleImage src={p.image} initial={p.house.name.charAt(0)} alt="" width={720} height={900} sizes="180px" /></span></span>
              <span className={styles.name}>{p.name}{loved.includes(p.slug) && <span className={styles.heart} role="img" aria-label="Loved"> ♥</span>}</span>
              <span className="mute">{p.house.name}</span>
            </Link>
            {look === "want" && <button type="button" onClick={() => { setStatus(p.slug, "have"); window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} aria-label={`Got ${p.name}`}>Got it</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
