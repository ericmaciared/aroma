import { accordLabel, type AccordKey } from "@/design/tokens";
import type { ShelfPerfume } from "./types";

/** Accords in the order their colours run into each other, cool to warm to dark: "By scent" makes a gradient. */
const SPECTRUM: AccordKey[] = ["aquatic", "green", "aromatic", "citrus", "white", "musky", "powdery", "rose", "fruity", "spicy", "amber", "gourmand", "woody", "smoky"];
const ADJECTIVE: Record<AccordKey, string> = {
  aquatic: "airy", green: "green", aromatic: "herbal", citrus: "bright", white: "floral", musky: "musky", powdery: "powdery",
  rose: "rosy", fruity: "juicy", spicy: "spicy", amber: "warm", gourmand: "sweet", woody: "woody", smoky: "smoky",
};

export type Arrangement = "recent" | "scent" | "house";
export type Group = { label: string; perfumes: ShelfPerfume[] };

const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

/** The collection in order, split where a new month, scent or house begins. */
export function arrange(perfumes: ShelfPerfume[], by: Arrangement): Group[] {
  const accord = (p: ShelfPerfume, i: number) => { const k = p.accords[i]?.key; return k ? SPECTRUM.indexOf(k) : SPECTRUM.length; };
  const list = [...perfumes].sort((a, b) =>
    by === "scent" ? accord(a, 0) - accord(b, 0) || accord(a, 1) - accord(b, 1) || a.name.localeCompare(b.name)
    : by === "house" ? a.house.name.localeCompare(b.house.name) || a.name.localeCompare(b.name)
    : b.at - a.at);
  const label = (p: ShelfPerfume) => by === "scent" ? (p.accords[0] ? accordLabel(p.accords[0].key) : "Not known yet") : by === "house" ? p.house.name : month.format(p.at);
  const groups: Group[] = [];
  for (const p of list) {
    const l = label(p), last = groups.at(-1);
    if (last?.label === l) last.perfumes.push(p); else groups.push({ label: l, perfumes: [p] });
  }
  return groups;
}

/** A shelf in a line, such as "Spicy and sweet, with a green side." */
export function describe(perfumes: ShelfPerfume[]) {
  const sum = new Map<AccordKey, number>();
  for (const p of perfumes) for (const a of p.accords) sum.set(a.key, (sum.get(a.key) ?? 0) + a.strength);
  const [a, b, c] = [...sum].sort((x, y) => y[1] - x[1]).map(([k]) => ADJECTIVE[k]);
  if (!a) return "";
  const first = a[0].toUpperCase() + a.slice(1);
  if (!b) return `${first}.`;
  return `${first} and ${b}${c ? `, with ${/^[aeiou]/.test(c) ? "an" : "a"} ${c} side` : ""}.`;
}

export type Slot = { x: number; y: number; w: number; /** Room for its name: its width and its share of the space either side. */ cell: number };
export type Rack = { slots: Slot[]; bottle: number; ledges: number[]; height: number };

/** Room under the last ledge for the names. */
const CAPTION = 44;

/**
 * Stands bottles on as few ledges as they fit at a good size. `ratios` are the bottles' widths over
 * their heights, in order; every bottle gets the same height.
 */
export function rack(ratios: number[], width: number, viewport: number): Rack {
  // Before the wall has been measured, every bottle waits (unseen) in the corner.
  if (!ratios.length || width <= 0) return { slots: ratios.map(() => ({ x: 0, y: 0, w: 0, cell: 0 })), bottle: 0, ledges: [], height: 0 };
  const phone = width < 640;
  const min = phone ? 132 : 190, max = phone ? 190 : Math.max(min, Math.min(300, viewport * 0.36));
  const gap = phone ? 12 : 20, between = phone ? 62 : 72;
  const total = ratios.reduce((a, b) => a + b, 0);
  let rows: number[][] = [], bottle = min;
  for (let k = 1; k <= ratios.length; k++) {
    rows = [[]];
    let seen = 0;
    ratios.forEach((r, i) => {
      if (rows.length < k && rows[rows.length - 1].length && seen + r / 2 > (total / k) * rows.length) rows.push([]);
      rows[rows.length - 1].push(i);
      seen += r;
    });
    bottle = Math.min(max, ...rows.map((row) => (width - gap * (row.length - 1)) / row.reduce((a, i) => a + ratios[i], 0)));
    if (bottle >= min) break;
  }
  const slots: Slot[] = [], ledges: number[] = [];
  rows.forEach((row, n) => {
    const y = n * (bottle + between);
    ledges.push(y + bottle);
    const used = row.reduce((a, i) => a + ratios[i] * bottle, 0);
    const space = Math.min((width - used) / Math.max(1, row.length - 1), bottle * 0.5);
    let x = (width - used - space * (row.length - 1)) / 2;
    for (const i of row) { const w = ratios[i] * bottle; slots[i] = { x, y, w, cell: w + space }; x += w + space; }
  });
  return { slots, bottle, ledges, height: rows.length * bottle + (rows.length - 1) * between + CAPTION };
}
