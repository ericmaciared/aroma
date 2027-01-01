import FACTS from "./house-facts.json";
import { charted, popularity } from "./popularity.mjs";
import type { PerfumeCard } from "./types";

/** How many perfumes of one house each round takes, among those ordered by our estimate. */
const PER_HOUSE = 3;

/**
 * The best known perfumes, most voted first. Perfumes without votes come after them, the ones on a best-seller list or that the house is
 * known for first (`known` in house-facts.json, with its source), then by our own popularity estimate, the oldest and the name.
 */
export function bestKnown(cards: PerfumeCard[], limit = Infinity): PerfumeCard[] {
  const voted = cards.filter((c) => c.votes > 0).sort((a, b) => b.votes - a.votes || a.slug.localeCompare(b.slug)).slice(0, limit);
  if (voted.length === limit) return voted;
  const ranked = cards.filter((c) => !c.votes).map((c) => {
    const house = (FACTS as Record<string, { known?: { names: string[] } }>)[c.house.slug];
    const at = house?.known?.names.indexOf(c.name) ?? -1;
    // A published best-seller leads, like the first one its house is known for.
    const place = charted({ house: c.house.name, name: c.name }) ? 0 : at < 0 ? Infinity : at;
    const { score } = popularity({ house: c.house.name, name: c.name, year: { value: c.year }, bestseller: at >= 0 }, { house });
    return { c, place, score: score ?? 0 };
  }).sort((a, b) => (a.place === b.place ? 0 : a.place - b.place) || b.score - a.score
    || (a.c.year ?? 9999) - (b.c.year ?? 9999) || a.c.name.localeCompare(b.c.name) || a.c.slug.localeCompare(b.c.slug)).map((r) => r.c);
  // Three of each house, then the next three of each, so the biggest house doesn't fill a page.
  const taken = new Map<string, number>(), named = new Set<string>(), rounds: PerfumeCard[][] = [[], []];
  for (const c of ranked) {
    const name = `${c.house.slug}/${c.name}`, n = taken.get(c.house.slug) ?? 0;
    // Another strength of one already in waits for the second round.
    const round = named.has(name) ? Math.max(1, Math.floor(n / PER_HOUSE)) : Math.floor(n / PER_HOUSE);
    if (!named.has(name) || round > 1) taken.set(c.house.slug, n + 1);
    named.add(name);
    (rounds[round] ??= []).push(c);
  }
  return [...voted, ...rounds.flat()].slice(0, limit);
}
