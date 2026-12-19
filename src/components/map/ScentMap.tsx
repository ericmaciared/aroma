"use client";
import Image from "next/image";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import { scentField } from "@/design/field";
import { WHEEL, anchor, blendAt, likeness, sumAccords, type MapPoint } from "@/lib/catalog/map";
import type { Accord } from "@/lib/catalog/types";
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

function describe(blend: Accord[]) {
  const [a, b, c] = [...blend].sort((x, y) => y.strength - x.strength);
  if (!a) return "A soft blend of everything";
  const rel = (x?: Accord) => (x ? x.strength / Math.max(1, a.strength) : 0);
  let out = accordLabel(a.key);
  if (b && rel(b) >= 0.25) out = rel(b) > 0.85 ? `${out} and ${accordLabel(b.key).toLowerCase()}` : `${out}, leaning ${accordLabel(b.key).toLowerCase()}`;
  if (b && c && rel(b) >= 0.25 && rel(c) >= 0.2) out += rel(c) > 0.85 ? ` and ${accordLabel(c.key).toLowerCase()}` : `, with a touch of ${accordLabel(c.key).toLowerCase()}`;
  return out;
}

/** A chosen blend: up to three accords, each with its own strength (10 to 100). */
type Pick = Accord[];
const MAX_MIX = 3;
const isAccord = (v: string | null): v is AccordKey => !!v && (WHEEL as string[]).includes(v);
const level = (n: number) => Math.max(10, Math.min(100, Math.round(n / 5) * 5 || 50));

const noop = () => () => {};
/** Reads ?mix=amber:100,musky:50,spicy:30 from a URL query. */
function readPick(search: string): Pick | null {
  const seen = new Set<string>();
  const mix = (new URLSearchParams(search).get("mix") ?? "").split(",").flatMap((part) => {
    const [k, v] = part.split(":");
    if (!isAccord(k) || seen.has(k)) return [];
    seen.add(k);
    return [{ key: k, strength: level(Number(v)) }];
  }).slice(0, MAX_MIX);
  return mix.length ? mix : null;
}
function writePick(p: Pick | null) {
  const u = new URL(location.href);
  u.searchParams.delete("mix");
  if (p?.length) u.searchParams.set("mix", p.map((a) => `${a.key}:${a.strength}`).join(","));
  history.replaceState(history.state, "", u.toString().replace(/%3A/g, ":").replace(/%2C/g, ","));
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
  // A shared link opens on its blend (read from the URL after hydration); once someone picks, their choice wins.
  const search = useSyncExternalStore(noop, () => location.search, () => "");
  const [chosen, setChosen] = useState<Pick | null | undefined>(undefined);
  const fromUrl = useMemo(() => readPick(search), [search]);
  const pick = chosen === undefined ? fromUrl : chosen;
  const setPick = useCallback((p: Pick | null) => { setChosen(p); writePick(p); }, []);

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

  const go = (to: Pt) => { touched.current = true; target.current = clamp(to); };
  const move = (to: Pt) => { if (pick) setPick(null); go(to); };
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
  const wanted = useMemo(() => (pick ? [...pick].sort((a, b) => b.strength - a.strength) : null), [pick]);
  const matches = useMemo(
    () => wanted && points.map((p) => ({ p, d: 1 - likeness(p.accords, wanted) })).sort((a, b) => a.d - b.d).slice(0, NEAR),
    [points, wanted],
  );
  const closest = useMemo(
    () => points.map((p) => ({ p, d: Math.hypot(p.x - qx, p.y - qy) })).sort((a, b) => a.d - b.d).slice(0, NEAR),
    [points, qx, qy],
  );
  const near = matches ?? closest;
  // Wandering: the wheel's pull, mixed toward the real accords of the closest perfumes as you near the centre.
  const blend = useMemo(() => {
    if (wanted) return wanted;
    const r = Math.min(1, Math.hypot(qx, qy));
    const wheel = blendAt(qx, qy);
    const around = sumAccords(closest.map(({ p, d }) => ({ accords: p.accords, w: 1 / (d + 0.15) })));
    return sumAccords([{ accords: wheel, w: r }, { accords: around, w: 1 - r * 0.8 }]).slice(0, 3);
  }, [wanted, qx, qy, closest]);
  const label = describe(blend);

  // A chosen blend moves the point to where its best matches sit.
  useEffect(() => {
    if (!matches?.length) return;
    const w = matches.map(({ d }) => Math.max(0.05, 1 - d));
    const sum = w.reduce((a, b) => a + b, 0);
    go({ x: matches.reduce((s, { p }, i) => s + p.x * w[i], 0) / sum, y: matches.reduce((s, { p }, i) => s + p.y * w[i], 0) / sum });
  }, [matches]);


  const nearKey = near.map((n) => n.p.slug).join(" ");
  const tint = blend[0] ? accordColor(blend[0].key) : "#e6d6c8";

  return (
    <div className={styles.map}>
      <div className={styles.left}>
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

        <Dots points={points} near={nearKey} focus={!!pick} />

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
      <Picker pick={pick} onChange={setPick} />
      </div>

      <aside className={styles.panel}>
        <div className={styles.field} style={{ background: scentField({ accords: blend.length ? blend : [{ key: "musky", strength: 100 }], seed: "map" }) }} aria-hidden />
        <div className={styles.panelBody}>
          <p className="label mute">{pick ? "Closest to" : "You are in"}</p>
          <p className={styles.where} aria-live="polite">{label}</p>
          <ol className={styles.list}>
            {near.map(({ p, d }) => (
              <li key={p.slug} className={styles.item}>
                <Link href={`/perfume/${p.slug}`} prefetch className={styles.card}>
                  <span className={styles.bottle}>
                    {p.image && <Image src={p.image} alt="" width={144} height={180} sizes="72px" />}
                  </span>
                  <span>
                    <span className={styles.name}>{p.name}</span>
                    <span className="small mute">{p.house}{matches && ` · ${Math.round((1 - d) * 100)}% match`}</span>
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

const Dots = memo(function Dots({ points, near, focus }: { points: MapPoint[]; near: string; focus: boolean }) {
  const set = new Set(near.split(" "));
  return (
    <div className={styles.dots} data-focus={focus || undefined} aria-hidden>
      {points.map((p) => (
        <span key={p.slug} className={styles.dot} data-near={set.has(p.slug) || undefined}
          style={{ ...at(p), ["--c" as string]: accordColor(p.top) }} />
      ))}
    </div>
  );
});

function Picker({ pick, onChange }: { pick: Pick | null; onChange: (p: Pick | null) => void }) {
  const mix = pick ?? [];
  const used = new Set(mix.map((a) => a.key));
  const set = (i: number, change: Partial<Accord>) => onChange(mix.map((a, j) => (j === i ? { ...a, ...change } : a)));
  const remove = (i: number) => { const next = mix.filter((_, j) => j !== i); onChange(next.length ? next : null); };
  const add = () => {
    // Suggest the free accord nearest on the wheel to the last one picked.
    const from = WHEEL.indexOf(mix[mix.length - 1].key);
    const next = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7].map((d) => WHEEL[(from + d + WHEEL.length) % WHEEL.length]).find((k) => !used.has(k))!;
    onChange([...mix, { key: next, strength: mix.length === 1 ? 50 : 25 }]);
  };
  return (
    <form className={styles.picker} aria-label="Build a blend" onSubmit={(e) => e.preventDefault()}>
      <span className={styles.pickLabel}>{mix.length ? "Your blend" : "Or build a blend"}</span>
      {mix.length === 0 && (
        <AccordSelect value="" taken={used} label="First accord" onPick={(k) => onChange([{ key: k, strength: 100 }])} empty="Pick an accord" />
      )}
      {mix.map((a, i) => (
        <div key={i} className={styles.row} style={{ ["--c" as string]: accordColor(a.key) }}>
          <AccordSelect value={a.key} taken={used} label={`Accord ${i + 1}`} onPick={(k) => set(i, { key: k })} />
          <input type="range" min={10} max={100} step={5} value={a.strength} className={styles.amount}
            aria-label={`How much ${accordLabel(a.key).toLowerCase()}`} aria-valuetext={`${a.strength} percent`}
            onChange={(e) => set(i, { strength: Number(e.target.value) })} />
          <button type="button" className={styles.remove} onClick={() => remove(i)} aria-label={`Remove ${accordLabel(a.key).toLowerCase()}`}>×</button>
        </div>
      ))}
      <div className={styles.actions}>
        {mix.length > 0 && mix.length < MAX_MIX && <button type="button" className={styles.add} onClick={add}>+ Add an accord</button>}
        {mix.length > 0 && <button type="button" className={styles.clear} onClick={() => onChange(null)}>Clear</button>}
      </div>
    </form>
  );
}

function AccordSelect({ value, taken, label, onPick, empty }: { value: AccordKey | ""; taken: Set<AccordKey>; label: string; onPick: (k: AccordKey) => void; empty?: string }) {
  return (
    <label className={styles.select} style={{ ["--c" as string]: value ? accordColor(value) : "transparent" }}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => isAccord(e.target.value) && onPick(e.target.value)}>
        {empty && <option value="">{empty}</option>}
        {WHEEL.filter((k) => k === value || !taken.has(k)).map((k) => <option key={k} value={k}>{accordLabel(k)}</option>)}
      </select>
    </label>
  );
}
