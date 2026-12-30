// Loads a Parfumo catalogue export into Supabase, with the same rules as scripts/fixture.mjs.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun scripts/load-catalogue.mjs <catalogue.json> <export-dir> [--dry-run] [--all-images]
//   <catalogue.json>  the export (one object per perfume, as the scraper writes it)
//   <export-dir>      folder the export's image paths are relative to (images/webp/...)
// Safe to re-run: houses, perfumers, notes and perfumes are upserted by slug, and each loaded
// perfume's notes, accords and perfumers are replaced. After-shaves, body and hair products
// (product_kind "ancillary") are skipped. Slugs and bottle paths come
// from house, name and concentration, never from a source. source_url is set only when a source asks for a
// credit (credit_url), and the perfume's page then shows it. Run `revalidateTag("catalog")` or redeploy afterwards.
// Only complete perfumes still on the market go on the site (catalogue/complete.mjs says what that means). One that isn't is taken off
// if an earlier load put it there, unless someone has it on a shelf, liked or reviewed it, or chose it as their signature.
// Bottles: only new or changed images are uploaded. Each upload's MD5 is remembered per Supabase
// project in <export-dir>/.uploaded-bottles.json; a bottle with no record yet counts as unchanged when
// the bucket already holds a file of the same size. --all-images uploads every bottle again.
// Every loaded bottle also gets its smaller sizes (catalogue/bottle-sizes.mjs), so the site never resizes a picture.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { syncSizes } from "./catalogue/bottle-sizes.mjs";
import { ready } from "./catalogue/complete.mjs";
import { marketStatus } from "./catalogue/market.mjs";
import { assignSlugs, slug } from "./catalogue/slugs.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const allImages = args.includes("--all-images");
const [catalogPath, exportDir] = args.filter((a) => !a.startsWith("--"));
if (!catalogPath || !exportDir) throw new Error("usage: bun scripts/load-catalogue.mjs <catalogue.json> <export-dir> [--dry-run] [--all-images]");

const accordMap = JSON.parse(fs.readFileSync("src/lib/catalog/accord-map.json", "utf8"));

// Big fashion and beauty houses are "designer"; the rest are niche.
const DESIGNER = new Set(["chanel", "dior", "guerlain", "tom-ford", "yves-saint-laurent", "giorgio-armani", "hermes", "jean-paul-gaultier",
  // Houses that came with Scento's dataset, by the type it gives them.
  "abercrombie-and-fitch", "ariana-grande", "azzaro", "balmain", "bentley", "beyonce", "billie-eilish", "boucheron", "burberry", "bvlgari", "cacharel", "calvin-klein", "carolina-herrera", "cartier", "chloe", "clinique", "coach", "davidoff", "dolce-and-gabbana", "dsquared2", "elie-saab", "elizabeth-arden", "estee-lauder", "etro", "givenchy", "gucci", "guess", "hollister", "hugo-boss", "issey-miyake", "jaguar", "jimmy-choo", "jennifer-lopez", "joop", "juicy-couture", "kayali", "kenneth-cole", "kenzo", "lacoste", "lancome", "loewe", "marc-jacobs", "mercedes-benz", "michael-kors", "miu-miu", "montblanc", "moschino", "mugler", "narciso-rodriguez", "nautica", "nina-ricci", "prada", "rabanne", "ralph-lauren", "rihanna", "roberto-cavalli", "salvatore-ferragamo", "sisley", "sol-de-janeiro", "taylor-swift", "tommy-hilfiger", "trussardi", "valentino", "van-cleef-and-arpels", "versace", "zadig-and-voltaire"]);

const all = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const known = all.filter((p) => p.product_kind !== "ancillary" && p.name && p.house);

assignSlugs(known);
const { shown, held, gaps } = ready(known);
let perfumes = shown;
console.log(`${shown.length} complete perfumes to show, ${held.length} held back (no ${Object.entries(gaps).map(([k, n]) => `${k}: ${n}`).join(", no ")})`);
// A file can also only take perfumes off, once market.json says they're gone.
if (!shown.length && !held.some((p) => marketStatus(p) === "gone")) throw new Error("no complete perfume in this file, so nothing was changed");

const db = dryRun ? null : createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const chunks = (list, n = 500) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
/** Every row a query matches, read 1000 at a time (the Data API's page limit). */
async function everyRow(what, query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) throw new Error(`${what}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}
// Held back, but on the site from an earlier load. The ones people use stay, and are updated like the rest.
let remove = [];
if (!dryRun) {
  const heldBySlug = new Map(held.map((p) => [p._slug, p]));
  const online = (await everyRow("perfumes", () => db.from("perfumes").select("id, slug").order("id"))).filter((r) => heldBySlug.has(r.slug));
  const used = new Set();
  for (const table of ["collection_items", "likes", "reviews"]) for (const r of await everyRow(table, () => db.from(table).select("perfume_id").order("perfume_id"))) used.add(r.perfume_id);
  const signatures = new Set((await everyRow("profiles", () => db.from("profiles").select("signature").not("signature", "is", null).order("id"))).map((r) => r.signature));
  const inUse = (r) => used.has(r.id) || signatures.has(r.slug);
  remove = online.filter((r) => !inUse(r));
  const kept = online.filter(inUse).map((r) => heldBySlug.get(r.slug));
  perfumes = [...shown, ...kept];
  if (kept.length) console.log(`${kept.length} held back but in someone's collection, so still online: ${kept.map((p) => p.name).join(", ")}`);
}

const uniq = (list, key) => [...new Map(list.map((x) => [x[key], x])).values()];
const houses = uniq(perfumes.map((p) => ({ slug: slug(p.house), name: p.house, kind: DESIGNER.has(slug(p.house)) ? "designer" : "niche" })), "slug");
const perfumers = uniq(perfumes.flatMap((p) => (p.perfumers ?? []).map((name) => ({ slug: slug(name), name }))), "slug");
const notes = uniq(perfumes.flatMap((p) => Object.values(p.notes ?? {}).flat().map((name) => ({ slug: slug(name), name }))), "slug");
const withImage = perfumes.filter((p) => p.image?.webp_720x900).length;
console.log(`${perfumes.length} perfumes (${all.length - known.length} ancillary skipped), ${houses.length} houses, ${perfumers.length} perfumers, ${notes.length} notes, ${withImage} bottle images`);
if (dryRun) process.exit(0);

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

// The smaller sizes the pages use: any these houses' bottles lack, and new ones for the bottles that changed.
await syncSizes(db.storage.from("bottles"), new Set(todo.map((t) => t.key.split("/")[0])), { bodies: new Map(todo.map((t) => [t.key, t.body])), log: console.log });

const perfumeRows = perfumes.map((p) => {
  const r = p.ratings ?? {};
  return {
    slug: p._slug, house_id: houseIds.get(slug(p.house)), name: p.name, launch_year: p.year ?? null,
    concentration: p.concentration ?? null, status: marketStatus(p) === "gone" ? "discontinued" : "current",
    image_path: imagePath.get(p._slug) ?? p.image_path ?? null,   // p.image_path: a bottle already in the bucket
    gender: p.gender ?? null,
    rating: r.scent?.score_out_of_10 ?? null, rating_votes: r.scent?.votes ?? 0,
    longevity_score: r.longevity?.score_out_of_10 ?? null, sillage_score: r.sillage?.score_out_of_10 ?? null,
    // The source site stays internal: perfumes is publicly readable, so its URL is not stored here.
    // The export JSON keeps source_url for our own re-scrapes. The exception is a site that asks for
    // a credit and a link where its facts are shown: the page shows the one stored here.
    source_url: p.credit_url ?? null,
    // Its notes are in the tiers they usually have, because nobody publishes its pyramid.
    notes_estimated: p.notes_estimated === true,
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
    links.perfume_accords.push({ perfume_id, family, strength: p.accord_strengths?.[rank] ?? accordMap.strengthByRank[rank] });
  });
}
for (const [table, rows] of Object.entries(links))
  for (const part of chunks(rows)) {
    const { error } = await db.from(table).insert(part);
    if (error) throw new Error(`${table}: ${error.message}`);
  }

// Last, so the site is never left with fewer perfumes than it should have if something above fails.
for (const part of chunks(remove, 200)) {
  const { error } = await db.from("perfumes").delete().in("id", part.map((r) => r.id));
  if (error) throw new Error(`taking off held-back perfumes: ${error.message}`);
}
if (remove.length) console.log(`Took ${remove.length} held-back perfumes off the site`);

console.log(`Loaded ${perfumeIds.size} perfumes, ${uploaded} bottles, ${links.perfume_notes.length} note links, ${links.perfume_accords.length} accords.`);
