// What a perfume needs before the site shows it. The rest stays in the catalogue file until the gap is filled.
import { allNotes } from "./compare.mjs";
import { marketStatus } from "./market.mjs";

/** Add a line here to ask for more, such as `perfumer: (p) => p.perfumers?.length`. */
export const REQUIRED = {
  picture: (p) => p.image?.webp_720x900,
  notes: (p) => allNotes(p).length,
  accords: (p) => p.accords?.length,
  "proof it's still sold": (p) => marketStatus(p) === "sold",
};
/** What a perfume still lacks: an empty list when it's ready to show. */
export const missing = (p) => Object.keys(REQUIRED).filter((k) => !REQUIRED[k](p));

/** Splits the catalogue into what the site shows and what it holds back, with a count of each gap. */
export function ready(perfumes) {
  const gaps = {}, shown = [], held = [];
  for (const p of perfumes) {
    const lacks = missing(p);
    for (const k of lacks) gaps[k] = (gaps[k] ?? 0) + 1;
    (lacks.length ? held : shown).push(p);
  }
  return { shown, held, gaps };
}
