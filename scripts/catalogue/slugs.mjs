export const slug = (s) =>
  s.replace(/°/g, "o ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Gives every perfume a unique `_slug`. A perfume that already has a `slug` keeps it, so learning
 * its concentration later doesn't move its page or lose it from people's collections.
 * New ones: the more-rated of two equal slugs keeps the plain one; the others get the year, then a counter.
 */
export function assignSlugs(perfumes) {
  const votes = (p) => p.ratings?.scent?.votes ?? 0;
  const taken = new Set();
  for (const p of perfumes) if (p.slug) {
    if (taken.has(p.slug)) throw new Error(`two perfumes have the slug ${p.slug}`);
    taken.add(p._slug = p.slug);
  }
  for (const p of perfumes.filter((x) => !x.slug).sort((a, b) => votes(b) - votes(a))) {
    const base = slug(`${p.house} ${p.name} ${p.concentration ?? ""}`);
    let s = base;
    if (taken.has(s) && p.year) s = `${base}-${p.year}`;
    for (let n = 2; taken.has(s); n++) s = `${base}-${n}`;
    taken.add(p._slug = s);
  }
}
