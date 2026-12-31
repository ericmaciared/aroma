import FACTS from "./house-facts.json";
import { LEVELS, popularity } from "./popularity.mjs";
import { keyToFamily, type Accord } from "./types";
import { occasion, seasons, SEASONS } from "./wear.mjs";

/**
 * Season, occasion, popularity and price as the perfume page shows them. All are our own estimates. Season and occasion follow from the
 * accords; popularity and price from what house-facts.json says about the house, with its sources. Nothing here comes from ratings or votes.
 *
 * Price is what 100 ml costs new, tax included, rounded up to the next ten euros. One figure stands for a whole house, except where it has
 * a dearer or cheaper line ("Les Exclusifs") or a strength priced apart (`by`). A house without a figure shows no price.
 */
type Fact = { value: number; said: string; url?: string; by_hand?: boolean };
type Price = { per100: number; said: string; url?: string; by_hand?: boolean; by?: Record<string, number> };
/** `starts`: every perfume whose name starts with it. `exclusive`: only sold in the house's own shops and a few others. */
type Line = { name: string; names?: string[]; starts?: string; price: Price; exclusive?: boolean };
type HouseFacts = { size?: Fact; shops?: Fact; places?: Fact; countries?: Fact; price?: Price; lines?: Line[] };

/** Euros for 100 ml, for the four steps under the figure. Each band ends where the next begins; the last has no end. */
const BANDS = [100, 180, 280];
export const PRICE_LEVELS = BANDS.length + 1;

export type Estimate = { level: number; word: string };
/** `on`: which parts of the bar are lit, spring to winter, or day and evening. */
export type Wear = { on: boolean[]; word: string };
export type Estimates = { season: Wear | null; occasion: Wear | null; popularity: Estimate | null; price: Estimate | null };

const OCCASIONS = { day: { on: [true, false], word: "Work and daytime" }, both: { on: [true, true], word: "Day or evening" }, evening: { on: [false, true], word: "Evenings out" } };
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Shown as one figure, rounded up to the next ten euros. The level is the band that figure falls in. */
export function roundedPrice(per100: number): Estimate {
  const euros = Math.ceil(per100 / 10) * 10;
  return { level: BANDS.filter((b) => euros >= b).length + 1, word: `About €${euros}` };
}

export function estimates(p: { name: string; house: { slug: string; name: string }; concentration: string | null; accords: Accord[] }): Estimates {
  const accords = p.accords.map((a) => ({ family: keyToFamily(a.key), strength: a.strength }));
  const best = seasons(accords), when = occasion(accords, p.concentration);
  const house = (FACTS as Record<string, HouseFacts>)[p.house.slug];
  const line = house?.lines?.find((l) => l.names?.includes(p.name) || (l.starts && p.name.startsWith(l.starts)));
  const price = line?.price ?? house?.price;
  // The year only orders perfumes inside a level, and the page shows the level alone.
  const { level } = popularity({ house: p.house.name, name: p.name, exclusive: line?.exclusive }, { house, year: 0 });
  const at = LEVELS.indexOf(level);
  return {
    season: best.length ? { on: SEASONS.map((s) => best.includes(s)), word: best.length === SEASONS.length ? "All year" : capital(best.join(" and ")) } : null,
    occasion: when && OCCASIONS[when],
    popularity: at < 0 ? null : { level: at + 1, word: capital(level) },
    price: price ? roundedPrice(price.by?.[p.concentration ?? ""] ?? price.per100) : null,
  };
}
