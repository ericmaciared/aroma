import type { AccordKey } from "@/design/tokens";
import type { Accord, PerfumeCard } from "./types";

/**
 * The accord wheel: neighbours smell related, so a perfume's mix of accords
 * places it between them. Fresh at the top, warm and dark at the bottom.
 */
export const WHEEL: AccordKey[] = [
  "citrus", "aromatic", "green", "aquatic", "musky", "powdery", "white",
  "rose", "fruity", "gourmand", "amber", "spicy", "smoky", "woody",
];

/** Unit-circle position of an accord, with citrus at the top, going clockwise. */
export function anchor(key: AccordKey) {
  const a = (WHEEL.indexOf(key) / WHEEL.length) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(a), y: Math.sin(a) };
}

export type MapPoint = {
  slug: string;
  name: string;
  house: string;
  image: string | null;
  /** Position in the wheel, from -1 to 1 on each axis. */
  x: number;
  y: number;
  /** Strongest accord, for the dot colour. */
  top: AccordKey;
  /** Up to four accords, strongest first: for matching a blend. */
  accords: Accord[];
};

function jitter(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Places each perfume at the strength-weighted average of its accords' anchors.
 * Averages crowd the centre, so distance from the centre is stretched until the
 * outermost tenth of perfumes reach the rim.
 */
export function placePerfumes(cards: PerfumeCard[]): MapPoint[] {
  const raw = cards.filter((c) => c.accords.length > 0).map((c) => {
    let x = 0, y = 0, w = 0;
    for (const a of c.accords.slice(0, 5)) {
      const p = anchor(a.key);
      const s = a.strength * a.strength; // favour the leading accords
      x += p.x * s; y += p.y * s; w += s;
    }
    return { c, x: x / w, y: y / w };
  });
  const radii = raw.map((r) => Math.hypot(r.x, r.y)).sort((a, b) => a - b);
  const reach = radii[Math.floor(radii.length * 0.9)] || 1;
  return raw.map(({ c, x, y }) => {
    const r = Math.hypot(x, y);
    const t = Math.atan2(y, x) + (jitter(c.slug) - 0.5) * 0.12;
    const stretched = Math.min(0.9, Math.sqrt(r / reach) * 0.86) + (jitter(c.slug + "r") - 0.5) * 0.05;
    return {
      slug: c.slug, name: c.name, house: c.house.name, image: c.image,
      x: Math.cos(t) * stretched, y: Math.sin(t) * stretched,
      top: c.accords[0].key,
      accords: c.accords.slice(0, 4),
    };
  });
}

/** The accords at a point on the wheel, strongest first: each accord's pull falls off with angle, and the centre is a soft blend. */
export function blendAt(x: number, y: number): Accord[] {
  const r = Math.min(1, Math.hypot(x, y));
  const t = Math.atan2(y, x);
  return WHEEL.map((key) => {
    const p = anchor(key);
    const d = Math.acos(Math.max(-1, Math.min(1, Math.cos(t - Math.atan2(p.y, p.x)))));
    const pull = Math.max(0, 1 - d / (Math.PI / 3.5));
    return { key, strength: Math.round(100 * (0.15 + 0.85 * r) * pull) };
  })
    .filter((a) => a.strength > 0)
    .sort((a, b) => b.strength - a.strength);
}

/** How alike two accord mixes are, from 0 to 1 (cosine similarity over the 14 families). */
export function likeness(a: Accord[], b: Accord[]) {
  const m = new Map(b.map((x) => [x.key, x.strength]));
  let dot = 0;
  for (const x of a) dot += x.strength * (m.get(x.key) ?? 0);
  const n = (v: Accord[]) => Math.sqrt(v.reduce((s, x) => s + x.strength * x.strength, 0));
  return dot / (n(a) * n(b) || 1);
}

/** Adds up accord mixes with weights, strongest first. */
export function sumAccords(mixes: { accords: Accord[]; w: number }[]): Accord[] {
  const total = new Map<AccordKey, number>();
  for (const { accords, w } of mixes) for (const a of accords) total.set(a.key, (total.get(a.key) ?? 0) + a.strength * w);
  const max = Math.max(1, ...total.values());
  return [...total].map(([key, v]) => ({ key, strength: Math.round((100 * v) / max) })).sort((a, b) => b.strength - a.strength);
}
