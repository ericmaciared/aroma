import type { AccordKey } from "@/design/tokens";
import type { PerfumeCard } from "@/lib/catalog/types";

export const ADJECTIVE: Record<AccordKey, string> = {
  aquatic: "airy", green: "green", aromatic: "herbal", citrus: "bright", white: "floral", musky: "musky", powdery: "powdery",
  rose: "rosy", fruity: "juicy", spicy: "spicy", amber: "warm", gourmand: "sweet", woody: "woody", smoky: "smoky",
};
/** Strength is stored by rank (100, 85, 70, ...), so 70 and up is a perfume's three strongest accords. */
const PROMINENT = 70;

/** How many perfumes in the whole catalogue have each accord among their three strongest. Accords no perfume has are left out. */
export type Catalogue = { key: AccordKey; count: number }[];
export type Analysis = {
  /** Such as "Spicy and sweet, with a green side." */
  line: string;
  /** Every accord in the catalogue, most common in the collection first. */
  accords: { key: AccordKey; count: number }[];
  covered: number;
  /** Accords no bottle has, the ones with most perfumes to choose from first. */
  missing: AccordKey[];
  /** With nothing missing, the accord fewest bottles have. */
  lightest: AccordKey | null;
};

/** What a collection smells of and what it hasn't got. A perfume counts towards each of its three strongest accords, not only the first. */
export function analyse(perfumes: PerfumeCard[], catalogue: Catalogue): Analysis {
  const count = new Map<AccordKey, number>();
  for (const p of perfumes) for (const a of p.accords) if (a.strength >= PROMINENT) count.set(a.key, (count.get(a.key) ?? 0) + 1);
  const choice = new Map(catalogue.map((a) => [a.key, a.count]));
  const accords = catalogue.map(({ key }) => ({ key, count: count.get(key) ?? 0 })).sort((a, b) => b.count - a.count || choice.get(b.key)! - choice.get(a.key)!);
  const missing = accords.filter((a) => !a.count).map((a) => a.key);
  const lightest = missing.length ? null : accords.at(-1)?.key ?? null;
  return { line: inWords(perfumes), accords, covered: accords.length - missing.length, missing, lightest };
}

/** What a collection smells of, such as "Spicy and sweet, with a green side.", or nothing when that isn't known. */
export function inWords(perfumes: PerfumeCard[]) {
  const sum = new Map<AccordKey, number>();
  for (const p of perfumes) for (const a of p.accords) sum.set(a.key, (sum.get(a.key) ?? 0) + a.strength);
  const [a, b, c] = [...sum].sort((x, y) => y[1] - x[1]).map(([k]) => ADJECTIVE[k]);
  if (!a) return "";
  const first = a[0].toUpperCase() + a.slice(1);
  if (!b) return `${first}.`;
  return `${first} and ${b}${c ? `, with ${/^[aeiou]/.test(c) ? "an" : "a"} ${c} side` : ""}.`;
}
