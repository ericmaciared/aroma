import type { AccordKey } from "@/design/tokens";
import type { ShelfPerfume } from "./types";

/** Accords in the order their colours run into each other, cool to warm to dark: "By scent" makes a gradient. */
const SPECTRUM: AccordKey[] = ["aquatic", "green", "aromatic", "citrus", "white", "musky", "powdery", "rose", "fruity", "spicy", "amber", "gourmand", "woody", "smoky"];
const ADJECTIVE: Record<AccordKey, string> = {
  aquatic: "airy", green: "green", aromatic: "herbal", citrus: "bright", white: "floral", musky: "musky", powdery: "powdery",
  rose: "rosy", fruity: "juicy", spicy: "spicy", amber: "warm", gourmand: "sweet", woody: "woody", smoky: "smoky",
};

export type Arrangement = "mine" | "scent" | "house";

export function arrange(perfumes: ShelfPerfume[], by: Arrangement, order: string[]) {
  const list = [...perfumes];
  const accord = (p: ShelfPerfume, i: number) => { const k = p.accords[i]?.key; return k ? SPECTRUM.indexOf(k) : SPECTRUM.length; };
  if (by === "scent") return list.sort((a, b) => accord(a, 0) - accord(b, 0) || accord(a, 1) - accord(b, 1));
  if (by === "house") return list.sort((a, b) => a.house.name.localeCompare(b.house.name) || a.name.localeCompare(b.name));
  // Bottles added since the last drag go to the end.
  const place = (p: ShelfPerfume) => { const i = order.indexOf(p.slug); return i < 0 ? order.length : i; };
  return list.sort((a, b) => place(a) - place(b));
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

export type Slot = { x: number; y: number; w: number };
export type Rack = { slots: Slot[]; bottle: number; ledges: number[]; height: number };

/**
 * Stands bottles on as few ledges as they fit at a good size. `ratios` are the bottles' widths over
 * their heights, in order; every bottle gets the same height.
 */
export function rack(ratios: number[], width: number, viewport: number): Rack {
  // Before the wall has been measured, every bottle waits (unseen) in the corner.
  if (!ratios.length || width <= 0) return { slots: ratios.map(() => ({ x: 0, y: 0, w: 0 })), bottle: 0, ledges: [], height: 0 };
  const phone = width < 640;
  const min = phone ? 132 : 190, max = phone ? 190 : Math.max(min, Math.min(300, viewport * 0.36));
  const gap = phone ? 12 : 20, between = phone ? 38 : 54;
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
    for (const i of row) { const w = ratios[i] * bottle; slots[i] = { x, y, w }; x += w + space; }
  });
  return { slots, bottle, ledges, height: rows.length * bottle + (rows.length - 1) * between };
}
