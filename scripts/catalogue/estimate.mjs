// Our estimates, worked out by fixed rules: the same facts always give the same answer, and no AI is asked.
// The rules in words are in .claude/skills/add-brand/guidelines.md. Change both together.
import { plain } from "./standardize.mjs";

// How much a note says about the whole perfume: a base note lasts longest.
const TIER = { top: 1, heart: 1.3, base: 1.5 };
// What the brand itself puts first counts double, whatever else it names half as much again, and so does the perfume's own name.
const FIRST = 2, ALSO = 1.5;
// What a brand's own description points at. "fresh" and "floral" fit several families; the ones in the perfume count.
const WORDS = {
  floral: ["white_floral", "rose"], fresh: ["citrus", "aquatic", "green"], santal: ["woody"], fougere: ["aromatic"], solar: ["white_floral"], oriental: ["amber"], ambery: ["amber"], vanilla: ["gourmand"], oud: ["woody", "smoky_leather"],
  oudh: ["woody", "smoky_leather"], leather: ["smoky_leather"], leathery: ["smoky_leather"], smoky: ["smoky_leather"], musk: ["musky"], marine: ["aquatic"], sweet: ["gourmand"], herbal: ["aromatic"],
  ...Object.fromEntries(["musky", "aquatic", "green", "citrus", "gourmand", "woody", "aromatic", "fruity", "amber", "powdery", "rose", "spicy"].map((f) => [f, [f]])),
};

/** Each accord with a strength from 20 to 100, strongest first. */
export function strengths(p) {
  const tier = new Map((p.notes ?? []).map((n) => [n.name, n.tier]));
  const boost = {}, has = (f) => (p.accords ?? []).some((a) => a.family === f);
  const meant = (word) => { const hit = (WORDS[word] ?? []).filter(has); return word === "fresh" && !hit.length ? ["white_floral"].filter(has) : hit; };
  let named = 0;
  for (const word of plain(p.says?.said).split(" ")) {
    const hit = meant(word).filter((f) => !boost[f]);
    if (hit.length) { for (const f of hit) boost[f] = named ? ALSO : FIRST; named++; }
  }
  for (const f of new Set(plain(p.name).split(" ").flatMap(meant))) boost[f] = (boost[f] ?? 1) * ALSO;
  const scored = (p.accords ?? []).map((a) => {
    const weights = (a.because ?? []).map((n) => TIER[tier.get(n)] ?? 0).sort((x, y) => y - x);
    return { ...a, score: weights.reduce((sum, w, i) => sum + w / 2 ** i, 0) * (boost[a.family] ?? 1), deepest: weights[0] ?? 0 };   // a second note in the same family adds half
  });
  const most = Math.max(...scored.map((a) => a.score), 0.01);
  return scored.sort((a, b) => b.score - a.score || b.deepest - a.deepest || a.family.localeCompare(b.family))
    .map((a) => ({ family: a.family, because: a.because, strength: Math.max(20, Math.round((a.score / most) * 20) * 5) }));
}
export const strengthWord = (n) => (n >= 75 ? "strong" : n >= 45 ? "medium" : "light");

// Points for spring, summer, autumn and winter.
const SEASON = {
  citrus: [2, 3, 0, 0], aquatic: [1, 3, 0, 0], green: [3, 2, 0, 0], white_floral: [3, 2, 0, 0], rose: [3, 1, 1, 0], fruity: [2, 2, 1, 0], aromatic: [2, 2, 1, 0], powdery: [2, 0, 2, 1], musky: [1, 1, 1, 1],
  woody: [0, 0, 3, 2], spicy: [0, 0, 3, 3], gourmand: [0, 0, 2, 3], amber: [0, 0, 2, 3], smoky_leather: [0, 0, 2, 3],
};
/** One season, or two when the second has at least 65% of its points. */
export function seasons(accords) {
  const sum = ["spring", "summer", "autumn", "winter"].map((name, i) => ({ name, points: accords.reduce((t, a) => t + (SEASON[a.family]?.[i] ?? 0) * a.strength, 0) }));
  const [one, two] = [...sum].sort((a, b) => b.points - a.points);
  return sum.filter((s) => s === one || (s === two && two.points >= one.points * 0.65)).map((s) => s.name);
}

const WOMEN = new Set(["rose", "white_floral", "fruity", "powdery", "gourmand"]), MEN = new Set(["aromatic", "woody", "smoky_leather", "spicy"]);
/** What the brand says wins. Otherwise two thirds of the accords must point one way. */
export function genderLean(stated, accords) {
  if (stated) return stated;
  const part = (set) => accords.filter((a) => set.has(a.family)).reduce((t, a) => t + a.strength, 0) / Math.max(1, accords.reduce((t, a) => t + a.strength, 0));
  return part(WOMEN) >= 2 / 3 ? "women" : part(MEN) >= 2 / 3 ? "men" : "unisex";
}

const step = (n, steps) => steps.filter((s) => (n ?? 0) >= s).length;
/** How big the house is, 1 to 5, from its own shops or the countries it sells in, whichever says more. */
export const houseLevel = (house) => 1 + Math.max(step(house?.shops?.value, [1, 30, 200, 1000]), step(house?.countries?.value, [5, 15, 50, 100]));
/** 0 to 100, with the reasons. A famous house carries its perfumes; the rest is what sets this one apart. */
export function popularity(p, { house, found, year = new Date().getFullYear() } = {}) {
  const why = [], add = (points, reason) => { why.push(`${points > 0 ? "+" : ""}${points} ${reason}`); return points; };
  const level = houseLevel(house);
  let score = add(level * 10, `house size ${level} of 5`);
  if (p.bestseller) score += add(20, "the brand calls it a bestseller");
  if (found?.countries >= 5) score += add(10, `sold in ${found.countries} or more countries`);
  if (found?.forms >= 3) score += add(10, `the scent also comes as ${found.forms} other products`);
  if (p.year?.value && year - p.year.value >= 10) score += add(10, "on sale for ten years or more");
  if (p.year?.value && year - p.year.value < 1) score += add(-10, "new this year");
  score = Math.max(0, Math.min(100, score));
  return { score, level: score >= 70 ? "very popular" : score >= 45 ? "popular" : score >= 25 ? "known to enthusiasts" : "little known", why };
}

export function estimate(p, context) {
  const accords = strengths(p);
  return { accords, gender_lean: genderLean(p.gender?.value, accords), seasons: seasons(accords), popularity: popularity(p, context) };
}
