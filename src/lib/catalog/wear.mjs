// When a perfume is worn, by fixed rules from its accords. Used by the site and by scripts/catalogue/estimate.mjs. The rules in words are in
// .claude/skills/add-brand/guidelines.md. Change both together. Families are the database's (accord_family).

export const SEASONS = ["spring", "summer", "autumn", "winter"];
// Points for spring, summer, autumn and winter.
const SEASON = {
  citrus: [2, 3, 0, 0], aquatic: [1, 3, 0, 0], green: [3, 2, 0, 0], white_floral: [3, 2, 0, 0], rose: [3, 1, 1, 0], fruity: [2, 2, 1, 0], aromatic: [2, 2, 1, 0], powdery: [2, 0, 2, 1], musky: [1, 1, 1, 1],
  woody: [0, 0, 3, 2], spicy: [0, 0, 3, 3], gourmand: [0, 0, 2, 3], amber: [0, 0, 2, 3], smoky_leather: [0, 0, 2, 3],
};
const CLOSE = 0.65;
/** One season, two when the second has at least 65% of the best one's points, or all four when even the last has. */
export function seasons(accords) {
  const sum = SEASONS.map((name, i) => ({ name, points: accords.reduce((t, a) => t + (SEASON[a.family]?.[i] ?? 0) * a.strength, 0) }));
  const [one, two, , last] = [...sum].sort((a, b) => b.points - a.points);
  if (!one.points) return [];
  if (last.points >= one.points * CLOSE) return SEASONS;
  return sum.filter((s) => s === one || (s === two && two.points >= one.points * CLOSE)).map((s) => s.name);
}

// From 1, fresh and light, to -1, rich and heavy.
const LIGHT = { citrus: 1, aquatic: 1, green: 1, aromatic: 1, musky: 0.5, powdery: 0.5, white_floral: 0.5, rose: 0.5, fruity: 0.5, woody: 0, spicy: -0.7, gourmand: -0.8, amber: -1, smoky_leather: -1 };
/**
 * Light perfumes suit work and daytime, rich ones evenings. An extrait counts as a little richer.
 * @param {{ family: string, strength: number }[]} accords
 * @param {string | null} [concentration]
 * @returns {"day" | "both" | "evening" | null}
 */
export function occasion(accords, concentration = null) {
  const all = accords.reduce((t, a) => t + a.strength, 0);
  if (!all) return null;
  const light = accords.reduce((t, a) => t + (LIGHT[a.family] ?? 0) * a.strength, 0) / all - (/extrait/i.test(concentration ?? "") ? 0.15 : 0);
  return light >= 0.4 ? "day" : light >= -0.2 ? "both" : "evening";
}
