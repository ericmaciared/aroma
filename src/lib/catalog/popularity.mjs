// How widely worn a perfume is, by fixed rules. Used by the site and by scripts/catalogue/estimate.mjs. The rules in words are in
// .claude/skills/add-brand/guidelines.md. Change both together.
import BEST_SELLERS from "../../../scripts/catalogue/best-sellers.json";
import { plain } from "../../../scripts/catalogue/standardize.mjs";

const step = (n, steps) => steps.filter((s) => (n ?? 0) >= s).length;
/**
 * How big the house is, 1 to 5, from its own shops or the countries it sells in, whichever says more. When we know how many places sell it,
 * that replaces the countries: a small house can be in many countries with a few shops in each. `size` is one set by hand.
 */
export const houseLevel = (house) => house?.size?.value
  ?? 1 + Math.max(step(house?.shops?.value, [1, 30, 200, 1000]), house?.places ? step(house.places.value, [50, 300, 1000, 10000]) : step(house?.countries?.value, [10, 25, 60, 100]));

/** The best-seller list that names this perfume. `flanker` when it names the line and this is another version of it. */
export function charted(p, list = BEST_SELLERS) {
  const name = plain(p.name), found = list.filter((b) => plain(b.house) === plain(p.house) && (name === plain(b.line) || name.startsWith(`${plain(b.line)} `)));
  const best = found.find((b) => b.where === "world") ?? found[0];
  return best && { ...best, flanker: name !== plain(best.line) };
}

export const LEVELS = ["rare", "uncommon", "well known", "mainstream", "everywhere"];
/**
 * How widely worn a perfume is among all perfumes, from "rare" to "everywhere". The house's reach gives the level, up to "well known". Only a
 * published best-seller list goes higher. The score orders perfumes: each level has its own 20 points, so small signs never change the level.
 * @param {any} p
 * @param {{ house?: any, found?: any, year?: number }} [context]
 * @returns {{ score: number | null, level: string, why: string[] }}
 */
export function popularity(p, { house, found, year = new Date().getFullYear() } = {}) {
  const size = houseLevel(house), chart = charted(p), why = [];
  if (!chart && !house?.shops && !house?.countries && !house?.places && !house?.size) return { score: null, level: "not known", why: ["the house's size isn't known"] };
  let level = size >= 4 ? 3 : size === 3 ? 2 : 1;
  if (chart) {
    level = Math.max(level, (chart.where === "world" ? 5 : 4) - (chart.flanker ? 1 : 0));
    why.push(`${chart.flanker ? `a version of ${chart.line}, ` : ""}on a best-seller list for ${chart.where === "world" ? "the world" : chart.where} (${chart.from})`);
  } else why.push(`house size ${size} of 5`);
  if (p.exclusive && !chart && level > 1) { level--; why.push("only sold in a few places"); }
  let score = level * 20 - 10;
  const add = (points, reason) => { score += points; why.push(`${points > 0 ? "+" : ""}${points} ${reason}`); };
  if (p.bestseller) add(5, "the brand calls it a bestseller");
  if (found?.forms >= 3) add(2, `the scent also comes as ${found.forms} other products`);
  if (p.year?.value && year - p.year.value >= 10) add(2, "on sale for ten years or more");
  if (p.year?.value && year - p.year.value < 1) add(-5, "new this year");
  return { score, level: LEVELS[level - 1], why };
}
