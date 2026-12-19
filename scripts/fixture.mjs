// Turns a catalogue scrape (JSON list) into catalogue table rows for the site's offline fixture.
// Usage: node scripts/fixture.mjs <scrape.json> <webp-dir>
// Writes src/lib/catalog/fixture.json and copies bottles to public/bottles/<house>/<slug>.webp.
// The Supabase loader should follow the same rules: slug(), accords by rank, 'general' notes.
import fs from "node:fs";
import path from "node:path";

const accordMap = JSON.parse(fs.readFileSync("src/lib/catalog/accord-map.json", "utf8"));
const [, , scrapePath, webpDir] = process.argv;
if (!scrapePath) throw new Error("usage: node scripts/fixture.mjs <scrape.json> <webp-dir>");
const scrape = JSON.parse(fs.readFileSync(scrapePath, "utf8"));

export const slug = (s) =>
  s.replace(/°/g, "o ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const houses = new Map(), perfumers = new Map(), notes = new Map();
const rows = { houses: [], perfumers: [], notes: [], perfumes: [], perfume_perfumers: [], perfume_notes: [], perfume_accords: [] };
const noteFamily = (name) => {
  const n = ` ${name.toLowerCase()} `;
  return accordMap.notes.find(([k]) => n.includes(k))?.[1] ?? null;
};
const idOf = (map, list, key, make) => {
  if (!map.has(key)) { const row = { id: list.length + 1, ...make() }; map.set(key, row.id); list.push(row); }
  return map.get(key);
};

scrape.forEach((p, i) => {
  const houseSlug = slug(p.house);
  const house_id = idOf(houses, rows.houses, houseSlug, () => ({ slug: houseSlug, name: p.house, kind: "designer", country_code: null, website: null }));
  const s = slug(`${p.house} ${p.name} ${p.concentration ?? ""}`);
  const id = i + 1;
  let image_path = null;
  if (p.image?.webp_720x900 && webpDir) {
    const src = path.join(webpDir, path.basename(p.image.webp_720x900));
    if (fs.existsSync(src)) {
      image_path = `${houseSlug}/${s}.webp`;
      fs.mkdirSync(path.join("public/bottles", houseSlug), { recursive: true });
      fs.copyFileSync(src, path.join("public/bottles", image_path));
    }
  }
  const r = p.ratings ?? {};
  rows.perfumes.push({
    id, slug: s, house_id, name: p.name, launch_year: p.year ?? null, concentration: p.concentration ?? null,
    tagline: null, description: null, longevity_hours: null, sillage: null, status: "current", mood_words: [],
    image_path, gender: p.gender ?? null,
    rating: r.scent?.score_out_of_10 ?? null, rating_votes: r.scent?.votes ?? 0,
    longevity_score: r.longevity?.score_out_of_10 ?? null, sillage_score: r.sillage?.score_out_of_10 ?? null,
    source_url: null, // sources stay private: never shipped with the site
  });
  for (const name of p.perfumers ?? []) {
    const perfumer_id = idOf(perfumers, rows.perfumers, slug(name), () => ({ slug: slug(name), name }));
    rows.perfume_perfumers.push({ perfume_id: id, perfumer_id });
  }
  for (const position of ["top", "heart", "base", "unstructured"]) {
    (p.notes?.[position] ?? []).forEach((name, sort) => {
      const note_id = idOf(notes, rows.notes, slug(name), () => ({ slug: slug(name), name, family: noteFamily(name) }));
      rows.perfume_notes.push({ perfume_id: id, note_id, position: position === "unstructured" ? "general" : position, sort });
    });
  }
  const seen = new Set();
  (p.accords ?? []).forEach((word, rank) => {
    const family = accordMap.map[word];
    if (!family || seen.has(family) || rank >= accordMap.strengthByRank.length) return;
    seen.add(family);
    rows.perfume_accords.push({ perfume_id: id, family, strength: accordMap.strengthByRank[rank] });
  });
});

fs.writeFileSync("src/lib/catalog/fixture.json", JSON.stringify(rows, null, 1) + "\n");
console.log(`${rows.perfumes.length} perfumes, ${rows.notes.length} notes, ${rows.perfume_accords.length} accords`);
