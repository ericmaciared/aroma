import FACTS from "./house-facts.json";
import { LEVELS, popularity } from "./popularity.mjs";

/**
 * Popularity and price as the perfume page shows them. Both are our own estimates, worked out from what
 * house-facts.json says about the house, with its sources. Nothing here comes from ratings or votes.
 *
 * Price is what 100 ml costs new, tax included, in four wide bands. One figure stands for a whole house, except where it has
 * a dearer or cheaper line ("Les Exclusifs") or a strength priced apart (`by`). A house without a figure shows no price.
 */
type Fact = { value: number; said: string; url?: string; by_hand?: boolean };
type Price = { per100: number; said: string; url?: string; by_hand?: boolean; by?: Record<string, number> };
/** `starts`: every perfume whose name starts with it. `exclusive`: only sold in the house's own shops and a few others. */
type Line = { name: string; names?: string[]; starts?: string; price: Price; exclusive?: boolean };
type HouseFacts = { size?: Fact; shops?: Fact; places?: Fact; countries?: Fact; price?: Price; lines?: Line[] };

/** Euros for 100 ml. Each band ends where the next begins; the last has no end. */
const BANDS = [100, 180, 280];
export const PRICE_LEVELS = BANDS.length + 1;

export type Estimate = { level: number; word: string };
export type Estimates = { popularity: Estimate | null; price: Estimate | null };

export function priceBand(per100: number): Estimate {
  const over = BANDS.filter((b) => per100 >= b).length;
  const word = over === 0 ? `Under €${BANDS[0]}` : over === BANDS.length ? `Over €${BANDS[over - 1]}` : `€${BANDS[over - 1]} to €${BANDS[over]}`;
  return { level: over + 1, word };
}

export function estimates(p: { name: string; house: { slug: string; name: string }; concentration: string | null }): Estimates {
  const house = (FACTS as Record<string, HouseFacts>)[p.house.slug];
  const line = house?.lines?.find((l) => l.names?.includes(p.name) || (l.starts && p.name.startsWith(l.starts)));
  const price = line?.price ?? house?.price;
  // The year only orders perfumes inside a level, and the page shows the level alone.
  const { level } = popularity({ house: p.house.name, name: p.name, exclusive: line?.exclusive }, { house, year: 0 });
  const at = LEVELS.indexOf(level);
  return {
    popularity: at < 0 ? null : { level: at + 1, word: level.charAt(0).toUpperCase() + level.slice(1) },
    price: price ? priceBand(price.by?.[p.concentration ?? ""] ?? price.per100) : null,
  };
}
