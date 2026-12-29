// A perfume the site already has: what a new look at its brand adds. Gaps are filled and the rest is only pointed at, so a
// load never swaps a fact for another by itself.
import { wordFor } from "./add.mjs";
import { materialOf, PYRAMID, TIERS } from "./notes.mjs";
import { plain } from "./standardize.mjs";

export const COLUMNS = "slug,name,concentration,launch_year,gender,status,image_path,rating,rating_votes,longevity_score,sillage_score,source_url,notes_estimated,houses(name),perfume_perfumers(perfumers(name)),perfume_accords(family,strength),perfume_notes(position,sort,notes(name))";

/** The site's row as the loader takes it, with everything the loader would otherwise empty. */
export function fromSite(row) {
  const tier = (t) => row.perfume_notes.filter((n) => n.position === (t === "unstructured" ? "general" : t)).sort((a, b) => a.sort - b.sort).map((n) => n.notes.name);
  const accords = [...row.perfume_accords].sort((a, b) => b.strength - a.strength), score = (n) => (n == null ? undefined : { score_out_of_10: n });
  return {
    source: "site", slug: row.slug, name: row.name, house: row.houses.name, year: row.launch_year, concentration: row.concentration, gender: row.gender,
    perfumers: row.perfume_perfumers.map((x) => x.perfumers.name), notes: Object.fromEntries(TIERS.map((t) => [t, tier(t)])), ...(row.notes_estimated && { notes_estimated: true }),
    accords: accords.map((a) => wordFor(a.family)), accord_strengths: accords.map((a) => a.strength),
    ratings: { ...(row.rating != null && { scent: { score_out_of_10: row.rating, votes: row.rating_votes } }), ...(row.longevity_score != null && { longevity: score(row.longevity_score) }), ...(row.sillage_score != null && { sillage: score(row.sillage_score) }) },
    ...(row.source_url && { credit_url: row.source_url }), image_path: row.image_path, ...(row.image_path && { image: { webp_720x900: "kept on the site" } }),
  };
}

/** The site's row for a profile: the same address, or the same name when either strength is unknown. */
export const onSiteAs = (rows, slug, p) => rows.find((r) => r.slug === slug) ?? rows.find((r) => plain(r.name) === plain(p.name) && (!r.concentration || !p.concentration || r.concentration === p.concentration.value)) ?? null;

/** `added` is new and gets loaded; `differs` is for the person to decide. `ours` takes our facts wherever both have one. */
export function addTo(row, record, { ours = false } = {}) {
  const site = fromSite(row), next = { ...site, sold_url: record.sold_url }, added = [], differs = [];
  for (const k of ["year", "concentration", "gender"]) {
    if (record[k] == null || record[k] === site[k]) continue;
    if (site[k] == null) { next[k] = record[k]; added.push(`${k}: ${record[k]}`); } else { differs.push(`${k}: the site says ${site[k]}, we found ${record[k]}`); if (ours) next[k] = record[k]; }
  }
  const names = (list) => list.map(plain).sort().join();
  if (record.perfumers.length && names(record.perfumers) !== names(site.perfumers)) {
    if (!site.perfumers.length) { next.perfumers = record.perfumers; added.push(`perfumer: ${record.perfumers.join(", ")}`); } else { differs.push(`perfumer: the site says ${site.perfumers.join(", ")}, we found ${record.perfumers.join(", ")}`); if (ours) next.perfumers = record.perfumers; }
  }
  const all = (r) => TIERS.flatMap((t) => (r.notes[t] ?? []).map((n) => `${t} ${materialOf(n)}`)), had = all(site), have = all(record), stated = !record.notes_estimated;
  if (had.join() !== have.join()) {
    const noPyramid = !PYRAMID.every((t) => site.notes[t].length), materials = (list) => new Set(list.map((x) => x.slice(x.indexOf(" ") + 1)));
    const keepsAll = materials(had).isSubsetOf(materials(have));
    // Ours is better when it loses no note and is a stated pyramid where the site has none or an estimate, or simply has more.
    const better = keepsAll && ((stated && (noPyramid || site.notes_estimated)) || (noPyramid && !stated) || (stated && have.length > had.length));
    const takeOurs = () => { next.notes = record.notes; next.accords = record.accords; next.accord_strengths = record.accord_strengths; if (stated) delete next.notes_estimated; else next.notes_estimated = true; };
    if (better) { takeOurs(); added.push(`notes: ${have.length} in a ${stated ? "stated" : "estimated"} pyramid, instead of ${had.length}`); } else if ([...materials(have)].some((m) => !materials(had).has(m)) || (stated && site.notes_estimated)) {
      const extra = [...materials(have).difference(materials(had))];
      differs.push(`notes: the site has ${had.length}, we found ${have.length}${extra.length ? `, with ${extra.join(", ")} that the site lacks` : " in other tiers"}`);
      if (ours) takeOurs();
    }
  }
  if (!site.image_path && record.image) { next.image = record.image; added.push("picture"); }
  return { record: next, added, differs };
}
