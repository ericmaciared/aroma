"use client";
import Image from "next/image";
import Link from "next/link";
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import { scentField } from "@/design/field";
import { WHEEL, anchor, blendAt, type MapPoint } from "@/lib/catalog/map";
import styles from "./ScentMap.module.css";

type Pt = { x: number; y: number };
const NEAR = 5;
const START: Pt = { x: 0.35, y: -0.3 };
/** Places something on the wheel: CSS turns --x and --y (-1 to 1) into a position, using the wheel radius --r. */
const at = (p: Pt) => ({ ["--x" as string]: p.x, ["--y" as string]: p.y });
const clamp = ({ x, y }: Pt): Pt => {
  const r = Math.hypot(x, y);
  return r > 1 ? { x: x / r, y: y / r } : { x, y };
};
const conic = `conic-gradient(from 0deg, ${[...WHEEL, WHEEL[0]].map((k, i) => `${accordColor(k)} ${(i / WHEEL.length) * 100}%`).join(", ")})`;

function describe(blend: { key: AccordKey }[]) {
  const [a, b] = blend;
  if (!a) return "A soft blend of everything";
  return b ? `${accordLabel(a.key)}, leaning ${accordLabel(b.key).toLowerCase()}` : accordLabel(a.key);
}

/**
 * The scent map: every perfume sits on a wheel of accords by its mix. Drag the point
 * (or use the arrow keys, or pick an accord) and the closest bottles drift in.
 * Before anyone touches it, the point wanders slowly so the map shows what it does.
 */
export function ScentMap({ points }: { points: MapPoint[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const target = useRef<Pt>(START);
  const touched = useRef(false);
  const pos = useRef<Pt>(START);
  const point = useRef<HTMLDivElement>(null);
  // Snapped to a 0.02 grid: React re-renders only when this changes, the point itself moves every frame.
  const [q, setQ] = useState<Pt>(START);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      if (!touched.current && !still.matches && !document.hidden) {
        const t = (now - t0) / 1000;
        target.current = { x: Math.cos(t * 0.16) * 0.55, y: Math.sin(t * 0.23) * 0.5 };
      }
      const k = still.matches ? 1 : 0.14;
      const p = pos.current;
      const n = { x: p.x + (target.current.x - p.x) * k, y: p.y + (target.current.y - p.y) * k };
      if (Math.abs(n.x - p.x) + Math.abs(n.y - p.y) > 0.0002) {
        pos.current = n;
        point.current?.style.setProperty("--x", String(n.x));
        point.current?.style.setProperty("--y", String(n.y));
        const s = { x: Math.round(n.x * 50) / 50, y: Math.round(n.y * 50) / 50 };
        setQ((o) => (o.x === s.x && o.y === s.y ? o : s));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const move = (to: Pt) => { touched.current = true; target.current = clamp(to); };
  const fromEvent = (e: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    const r = parseFloat(getComputedStyle(stage.current!).getPropertyValue("--r")) / 100 || 0.4;
    return { x: ((e.clientX - box.left) / box.width - 0.5) / r, y: ((e.clientY - box.top) / box.height - 0.5) / r };
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    move(fromEvent(e));
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.2 : 0.06;
    const d: Record<string, Pt> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
    if (d[e.key]) { e.preventDefault(); move({ x: target.current.x + d[e.key].x, y: target.current.y + d[e.key].y }); }
    if (e.key === "Home") { e.preventDefault(); move({ x: 0, y: 0 }); }
  };

  // Rounded so the nearest list and the blend change in steps, not every frame.
  const qx = q.x, qy = q.y;
  const near = useMemo(
    () => points.map((p) => ({ p, d: Math.hypot(p.x - qx, p.y - qy) })).sort((a, b) => a.d - b.d).slice(0, NEAR),
    [points, qx, qy],
  );
  const blend = useMemo(() => blendAt(qx, qy), [qx, qy]);
  const label = describe(blend);
  const nearKey = near.map((n) => n.p.slug).join(" ");
  const tint = blend[0] ? accordColor(blend[0].key) : "#e6d6c8";

  return (
    <div className={styles.map}>
      <div
        ref={stage}
        className={styles.stage}
        data-dragging={dragging || undefined}
        onPointerDown={onDown}
        onPointerMove={(e) => dragging && move(fromEvent(e))}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <div className={styles.wheel} style={{ background: conic }} aria-hidden />
        <div className={styles.veil} aria-hidden />

        {WHEEL.map((k) => {
          const a = anchor(k);
          return (
            <button
              key={k}
              type="button"
              className={styles.accord}
              style={{ ...at(a), ["--c" as string]: accordColor(k) }}
              onClick={() => move({ x: a.x * 0.82, y: a.y * 0.82 })}
            >
              {accordLabel(k)}
            </button>
          );
        })}

        <Dots points={points} near={nearKey} />

        <div className={styles.thumbs} aria-hidden>
          {near.slice(0, 3).map(({ p }, i) => p.image && (
            <span key={p.slug} className={styles.thumb} style={{ ...at(p), ["--i" as string]: i }}>
              <Image src={p.image} alt="" width={72} height={90} sizes="72px" />
            </span>
          ))}
        </div>

        <div
          ref={point}
          className={styles.point}
          style={{ ...at(q), ["--c" as string]: tint } as CSSProperties}
          tabIndex={0}
          role="application"
          aria-roledescription="scent position"
          aria-label={`${label}. Use the arrow keys to move, Home to return to the centre.`}
          onKeyDown={onKey}
        />
      </div>

      <aside className={styles.panel}>
        <div className={styles.field} style={{ background: scentField({ accords: blend.length ? blend : [{ key: "musky", strength: 100 }], seed: "map" }) }} aria-hidden />
        <div className={styles.panelBody}>
          <p className="label mute">You are in</p>
          <p className={styles.where} aria-live="polite">{label}</p>
          <ol className={styles.list}>
            {near.map(({ p }) => (
              <li key={p.slug} className={styles.item}>
                <Link href={`/perfume/${p.slug}`} prefetch className={styles.card}>
                  <span className={styles.bottle}>
                    {p.image && <Image src={p.image} alt="" width={144} height={180} sizes="72px" />}
                  </span>
                  <span>
                    <span className={styles.name}>{p.name}</span>
                    <span className="small mute">{p.house}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {blend[0] && (
            <Link className={styles.all} href={`/search?accord=${blend[0].key}`}>All {accordLabel(blend[0].key).toLowerCase()} perfumes</Link>
          )}
        </div>
      </aside>
    </div>
  );
}

const Dots = memo(function Dots({ points, near }: { points: MapPoint[]; near: string }) {
  const set = new Set(near.split(" "));
  return (
    <div className={styles.dots} aria-hidden>
      {points.map((p) => (
        <span key={p.slug} className={styles.dot} data-near={set.has(p.slug) || undefined}
          style={{ ...at(p), ["--c" as string]: accordColor(p.top) }} />
      ))}
    </div>
  );
});
