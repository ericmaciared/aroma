import FACTS from "./house-facts.json";
import { charted, popularity } from "./popularity.mjs";
import type { PerfumeCard } from "./types";

/** At most this many of one house among the perfumes ordered by our estimate, so the biggest house doesn't fill the list. */
const PER_HOUSE = 3;

/**
 * The best known perfumes, most voted first. Perfumes without votes come after them, the ones on a best-seller list or that the house is
 * known for first (`known` in house-facts.json, with its source), then by our own popularity estimate, the oldest and the name.
 */
export function bestKnown(cards: PerfumeCard[], limit: number): PerfumeCard[] {
  const voted = cards.filter((c) => c.votes > 0).sort((a, b) => b.votes - a.votes || a.slug.localeCompare(b.slug)).slice(0, limit);
  if (voted.length === limit) return voted;
  const ranked = cards.filter((c) => !c.votes).map((c) => {
    const house = (FACTS as Record<string, { known?: { names: string[] } }>)[c.house.slug];
    const place = house?.known?.names.indexOf(c.name) ?? -1;
    const { score } = popularity({ house: c.house.name, name: c.name, year: { value: c.year }, bestseller: place >= 0 }, { house });
    return { c, known: place >= 0 || !!charted({ house: c.house.name, name: c.name }), score: score ?? 0, place: place < 0 ? Infinity : place };
  }).sort((a, b) => Number(b.known) - Number(a.known) || b.score - a.score || (a.place === b.place ? 0 : a.place - b.place)
    || (a.c.year ?? 9999) - (b.c.year ?? 9999) || a.c.name.localeCompare(b.c.name)).map((r) => r.c);
  const taken = new Map<string, number>(), first: PerfumeCard[] = [], rest: PerfumeCard[] = [];
  const named = new Set<string>();
  for (const c of ranked) {
    // Another strength of one already in waits with the rest.
    const name = `${c.house.slug}/${c.name}`;
    if (named.has(name)) { rest.push(c); continue; }
    named.add(name);
    const n = taken.get(c.house.slug) ?? 0;
    taken.set(c.house.slug, n + 1);
    (n < PER_HOUSE ? first : rest).push(c);
  }
  return [...voted, ...first, ...rest].slice(0, limit);
}
