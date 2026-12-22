import type { AccordKey } from "@/design/tokens";
import type { PerfumeCard } from "@/lib/catalog/types";

const ADJECTIVE: Record<AccordKey, string> = {
  aquatic: "airy", green: "green", aromatic: "herbal", citrus: "bright", white: "floral", musky: "musky", powdery: "powdery",
  rose: "rosy", fruity: "juicy", spicy: "spicy", amber: "warm", gourmand: "sweet", woody: "woody", smoky: "smoky",
};

/** A shelf in a line, such as "Spicy and sweet, with a green side." */
export function describe(perfumes: PerfumeCard[]) {
  const sum = new Map<AccordKey, number>();
  for (const p of perfumes) for (const a of p.accords) sum.set(a.key, (sum.get(a.key) ?? 0) + a.strength);
  const [a, b, c] = [...sum].sort((x, y) => y[1] - x[1]).map(([k]) => ADJECTIVE[k]);
  if (!a) return "";
  const first = a[0].toUpperCase() + a.slice(1);
  if (!b) return `${first}.`;
  return `${first} and ${b}${c ? `, with ${/^[aeiou]/.test(c) ? "an" : "a"} ${c} side` : ""}.`;
}
