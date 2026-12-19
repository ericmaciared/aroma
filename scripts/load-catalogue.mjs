// Loads a Parfumo catalogue export into Supabase, with the same rules as scripts/fixture.mjs.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun scripts/load-catalogue.mjs <catalogue.json> <export-dir> [--dry-run] [--all-images]
//   <catalogue.json>  the export (one object per perfume, as the scraper writes it)
//   <export-dir>      folder the export's image paths are relative to (images/webp/...)
// Safe to re-run: houses, perfumers, notes and perfumes are upserted by slug, and each loaded
// perfume's notes, accords and perfumers are replaced. After-shaves, body and hair products
// (product_kind "ancillary") are skipped. Nothing public names the data source: slugs and bottle
// paths come from house, name and concentration, and source_url is left empty. Run `revalidateTag("catalog")` or redeploy afterwards.
// Bottles: only new or changed images are uploaded. Each upload's MD5 is remembered per Supabase
// project in <export-dir>/.uploaded-bottles.json; a bottle with no record yet counts as unchanged when
// the bucket already holds a file of the same size. --all-images uploads every bottle again.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const allImages = args.includes("--all-images");
const [catalogPath, exportDir] = args.filter((a) => !a.startsWith("--"));
if (!catalogPath || !exportDir) throw new Error("usage: bun scripts/load-catalogue.mjs <catalogue.json> <export-dir> [--dry-run] [--all-images]");

const accordMap = JSON.parse(fs.readFileSync("src/lib/catalog/accord-map.json", "utf8"));
const slug = (s) =>
  s.replace(/°/g, "o ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Big fashion and beauty houses are "designer"; the rest of the first brand list is niche.
const DESIGNER = new Set(["chanel", "dior", "guerlain", "tom-ford", "yves-saint-laurent", "giorgio-armani", "hermes", "jean-paul-gaultier"]);

const all = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const perfumes = all.filter((p) => p.product_kind !== "ancillary" && p.name && p.house);

// Slugs must be unique: the same name and concentration can appear twice (reissues, editions).
// The more-rated one keeps the plain slug; the others get the year, then a counter.
const votes = (p) => p.ratings?.scent?.votes ?? 0;
const taken = new Set();
for (const p of [...perfumes].sort((a, b) => votes(b) - votes(a))) {
  const base = slug(`${p.house} ${p.name} ${p.concentration ?? ""}`);
  let s = base;
  if (taken.has(s) && p.year) s = `${base}-${p.year}`;
  for (let n = 2; taken.has(s); n++) s = `${base}-${n}`;
  taken.add(s);
  p._slug = s;
}

const uniq = (list, key) => [...new Map(list.map((x) => [x[key], x])).values()];
const houses = uniq(perfumes.map((p) => ({ slug: slug(p.house), name: p.house, kind: DESIGNER.has(slug(p.house)) ? "designer" : "niche" })), "slug");
const perfumers = uniq(perfumes.flatMap((p) => (p.perfumers ?? []).map((name) => ({ slug: slug(name), name }))), "slug");
const notes = uniq(perfumes.flatMap((p) => Object.values(p.notes ?? {}).flat().map((name) => ({ slug: slug(name), name }))), "slug");
const withImage = perfumes.filter((p) => p.image?.webp_720x900).length;
console.log(`${perfumes.length} perfumes (${all.length - perfumes.length} ancillary skipped), ${houses.length} houses, ${perfumers.length} perfumers, ${notes.length} notes, ${withImage} bottle images`);
if (dryRun) process.exit(0);

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const chunks = (list, n = 500) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
async function upsert(table, rows, onConflict) {
  const ids = new Map();
  for (const part of chunks(rows)) {
    const { data, error } = await db.from(table).upsert(part, { onConflict }).select(`id, ${onConflict}`);
    if (error) throw new Error(`${table}: ${error.message}`);
    for (const r of data) ids.set(r[onConflict], r.id);
  }
  return ids;
}

const houseIds = await upsert("houses", houses, "slug");
const perfumerIds = await upsert("perfumers", perfumers, "slug");
const noteIds = await upsert("notes", notes, "slug");

// Bottles: upload each new or changed WebP to the public bottles bucket at <house-slug>/<perfume-slug>.webp,
// eight at a time. (The bucket's own ETags aren't plain MD5s, so changes are tracked here instead.)
async function storedSizes(folders) {
  const sizes = new Map();
  for (const folder of folders)
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from("bottles").list(folder, { limit: 1000, offset });
      if (error) throw new Error(`list ${folder}: ${error.message}`);
      for (const o of data) if (o.metadata?.size != null) sizes.set(`${folder}/${o.name}`, Number(o.metadata.size));
      if (data.length < 1000) break;
    }
  return sizes;
}
const manifestPath = path.join(exportDir, ".uploaded-bottles.json");
const manifests = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
const project = new URL(process.env.SUPABASE_URL).host;
const record = (manifests[project] ??= {});
const saveManifest = () => fs.writeFileSync(manifestPath, JSON.stringify(manifests));
const imagePath = new Map();
const todo = [];
for (const p of perfumes) {
  const rel = p.image?.webp_720x900;
  if (!rel) continue;
  const file = path.join(exportDir, rel);
  if (!fs.existsSync(file)) continue;
  const key = `${slug(p.house)}/${p._slug}.webp`;
  imagePath.set(p._slug, key);
  const body = fs.readFileSync(file);
  todo.push({ key, body, hash: crypto.createHash("md5").update(body).digest("hex") });
}
const sizes = allImages ? new Map() : await storedSizes(new Set(todo.map((t) => t.key.split("/")[0])));
const changed = todo.filter((t) => {
  if (allImages) return true;
  if (record[t.key]) return record[t.key] !== t.hash || !sizes.has(t.key);
  if (sizes.get(t.key) === t.body.length) { record[t.key] = t.hash; return false; }   // uploaded before this record existed
  return true;
});
saveManifest();
console.log(`${changed.length} bottles to upload, ${todo.length - changed.length} unchanged`);
let uploaded = 0;
for (const part of chunks(changed, 8)) {
  await Promise.all(part.map(async ({ key, body, hash }) => {
    const { error } = await db.storage.from("bottles").upload(key, body, { contentType: "image/webp", upsert: true });
    if (error) throw new Error(`upload ${key}: ${error.message}`);
    record[key] = hash;
  }));
  uploaded += part.length;
  saveManifest();
  if (uploaded % 96 === 0) console.log(`  ${uploaded} bottles uploaded`);
}

const perfumeRows = perfumes.map((p) => {
  const r = p.ratings ?? {};
  return {
    slug: p._slug, house_id: houseIds.get(slug(p.house)), name: p.name, launch_year: p.year ?? null,
    concentration: p.concentration ?? null, status: "current",
    image_path: imagePath.get(p._slug) ?? null, gender: p.gender ?? null,
    rating: r.scent?.score_out_of_10 ?? null, rating_votes: r.scent?.votes ?? 0,
    longevity_score: r.longevity?.score_out_of_10 ?? null, sillage_score: r.sillage?.score_out_of_10 ?? null,
    // The source site stays internal: perfumes is publicly readable, so its URL is not stored here.
    // The export JSON keeps source_url for our own re-scrapes.
    source_url: null,
  };
});
const perfumeIds = await upsert("perfumes", perfumeRows, "slug");

// Replace each loaded perfume's links so a re-run never duplicates or leaves stale rows.
const loaded = [...perfumeIds.values()];
for (const table of ["perfume_perfumers", "perfume_notes", "perfume_accords"])
  for (const part of chunks(loaded)) {
    const { error } = await db.from(table).delete().in("perfume_id", part);
    if (error) throw new Error(`${table}: ${error.message}`);
  }

const links = { perfume_perfumers: [], perfume_notes: [], perfume_accords: [] };
for (const p of perfumes) {
  const perfume_id = perfumeIds.get(p._slug);
  for (const name of new Set(p.perfumers ?? [])) links.perfume_perfumers.push({ perfume_id, perfumer_id: perfumerIds.get(slug(name)) });
  for (const position of ["top", "heart", "base", "unstructured"]) {
    const seen = new Set();
    (p.notes?.[position] ?? []).forEach((name, sort) => {
      const note_id = noteIds.get(slug(name));
      if (seen.has(note_id)) return;   // a note listed twice in one tier
      seen.add(note_id);
      links.perfume_notes.push({ perfume_id, note_id, position: position === "unstructured" ? "general" : position, sort });
    });
  }
  const families = new Set();
  (p.accords ?? []).forEach((word, rank) => {
    const family = accordMap.map[word];
    if (!family || families.has(family) || rank >= accordMap.strengthByRank.length) return;
    families.add(family);
    links.perfume_accords.push({ perfume_id, family, strength: accordMap.strengthByRank[rank] });
  });
}
for (const [table, rows] of Object.entries(links))
  for (const part of chunks(rows)) {
    const { error } = await db.from(table).insert(part);
    if (error) throw new Error(`${table}: ${error.message}`);
  }

console.log(`Loaded ${perfumeIds.size} perfumes, ${uploaded} bottles, ${links.perfume_notes.length} note links, ${links.perfume_accords.length} accords.`);
