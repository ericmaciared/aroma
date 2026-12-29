// Builds the catalogue: brand sites, shops, Osmetheca, Parfumo and Fragrantica, compared, cleaned and ready to load.
// Usage: bun scripts/catalogue/run.mjs <catalogue.json> <out-dir> [--houses "Diptyque,Creed"] [--import fragrantica=<file.json>] [--no-shops] [--offline] [--reuse]
//   <catalogue.json>   the Parfumo export we already have
//   --houses           read only these brands' sites and no shops (default: every open one with a reader)
//   --import           a licensed export in the catalogue's own record format (see README)
//   --no-shops         brand sites only
//   --offline          no brand sites or shops, only comparison and clean-up
//   --reuse            what the last run in <out-dir> read, without visiting any site: for trying a new rule
// Writes <out-dir>/catalogue.json, which scripts/load-catalogue.mjs loads, and <out-dir>/report.md.
// It never writes to the database. Pages are cached in <out-dir>/cache, so a stopped run carries on.
import fs from "node:fs";
import path from "node:path";
import { newPerfumes } from "./add.mjs";
import { createBrowser } from "./browser.mjs";
import { allNotes, mergePerfume } from "./compare.mjs";
import { createReader, Refused } from "./fetch.mjs";
import { matchRecords } from "./match.mjs";
import { brandPyramid, consolidate, estimate, likelyTier, PYRAMID, settle, usualTier } from "./notes.mjs";
import { readBrand } from "./official.mjs";
import { applyReference, readReference, vocabularyOf } from "./reference.mjs";
import { readShop, SHOPS } from "./shops.mjs";
import { SOURCES, mayRead } from "./sources.mjs";
import { assignSlugs } from "./slugs.mjs";
import { cleanPerfumers, noteNames } from "./standardize.mjs";
import { report } from "./report.mjs";

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const houses = option("--houses")?.split(",").map((h) => h.trim());
const imported = option("--import");
const offline = args.includes("--offline"), reuse = args.includes("--reuse"), noShops = args.includes("--no-shops") || !!houses;
const [cataloguePath, outDir] = args.filter((a) => !a.startsWith("--"));
if (!cataloguePath || !outDir) throw new Error('usage: bun scripts/catalogue/run.mjs <catalogue.json> <out-dir> [--houses "A,B"] [--import fragrantica=<file.json>] [--offline]');
for (const h of houses ?? []) if (!SOURCES[h]?.reader) throw new Error(`no brand reader for ${h}`);
fs.mkdirSync(outDir, { recursive: true });

const all = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
const perfumes = all.filter((p) => p.product_kind !== "ancillary" && p.name && p.house);
assignSlugs(perfumes);   // before anything changes, so every page keeps its address

const counts = new Map();
for (const p of perfumes) for (const n of allNotes(p)) counts.set(n, (counts.get(n) ?? 0) + 1);
const noteName = noteNames(counts);
const vocabulary = [...new Set([...counts.keys()].map(noteName))].filter((n) => n.length > 3 && counts.get(n) >= 5);

let official = [], shops = [], reference = [];
const skipped = [];
if (reuse) {
  [official, shops, reference] = ["official", "shops", "reference"].map((f) => JSON.parse(fs.readFileSync(path.join(outDir, `${f}.json`), "utf8")));
} else if (!offline) {
  const read = createReader(path.join(outDir, "cache")), browse = createBrowser(path.join(outDir, "cache"), read);
  const wanted = Object.entries(SOURCES).filter(([house, s]) => s.reader && mayRead(s) && (!houses || houses.includes(house)));
  // Different sites at once; within a site, one page at a time.
  const shopNames = noShops ? [] : Object.keys(SHOPS).filter((s) => mayRead(SOURCES[s]));
  const jobs = [
    ...wanted.map(([house, s]) => [house, official, readBrand(house, s.reader, read, { vocabulary, browse }, console.log)]),
    ...(!houses && mayRead(SOURCES.Osmetheca) ? [["Osmetheca", reference, readReference(read, console.log)]] : []),
    ...shopNames.map((s) => [s, shops, readShop(s, perfumes, read, console.log)]),
  ];
  const results = await Promise.allSettled(jobs.map(([, , job]) => job));
  await browse.close();
  results.forEach((r, i) => {
    const [name, into] = jobs[i];
    if (r.status === "fulfilled") into.push(...r.value);
    else if (r.reason instanceof Refused) { skipped.push(`${name}: ${r.reason.message}`); console.error(skipped.at(-1)); }
    else throw r.reason;
  });
  fs.writeFileSync(path.join(outDir, "shops.json"), JSON.stringify(shops, null, 1));
  fs.writeFileSync(path.join(outDir, "reference.json"), JSON.stringify(reference, null, 1));
  fs.writeFileSync(path.join(outDir, "official.json"), JSON.stringify(official, null, 1));
}

let fragrantica = [];
if (imported) {
  const [name, file] = imported.split("=");
  if (name !== "fragrantica" || !file) throw new Error("--import takes fragrantica=<file.json>");
  if (!SOURCES.fragrantica.permission) throw new Error("Record Fragrantica's licence as `permission` in sources.mjs before importing its data.");
  fragrantica = JSON.parse(fs.readFileSync(file, "utf8"));
}

// A house the export doesn't have at all: what its site sells becomes its catalogue.
const added = newPerfumes(perfumes, official, noteName);
const known = official.filter((r) => !added.some((p) => p.house === r.house));
const brand = matchRecords(perfumes, known), frag = matchRecords(perfumes, fragrantica);
const byPerfume = ({ matched }) => {
  const map = new Map(), twice = [];
  for (const { perfume, record } of matched) {
    if (map.has(perfume)) twice.push(record);
    else map.set(perfume, record);
  }
  return { map, twice };
};
// Each shop is matched by itself: two shops selling a perfume in different strengths isn't two products.
const shopMatches = Object.keys(SHOPS).map((s) => matchRecords(perfumes, shops.filter((r) => r.shop === s)));
const shopMaps = shopMatches.map((m) => byPerfume(m).map);
const b = byPerfume(brand), f = byPerfume(frag);

let merged = perfumes.map((p) => {
  const { _slug, ...record } = mergePerfume(p, { official: b.map.get(p), fragrantica: f.map.get(p), shops: shopMaps.map((m) => m.get(p)).filter(Boolean) }, noteName);
  return { ...record, slug: _slug };
});
assignSlugs([...merged, ...added]);
for (const { _slug, ...record } of added) merged.push({ ...record, slug: _slug });
for (const p of merged) delete p._slug;

const usual = usualTier(perfumes);
// The brand's own pyramid shapes a list that has none; the list's other notes go where they usually are.
const official_of = new Map([...b.map].map(([p, record]) => [p._slug, record]));
merged = merged.map((p) => {
  const page = brandPyramid(official_of.get(p.slug), noteName);
  if (!page || PYRAMID.some((t) => p.notes[t]?.length)) return p;
  const { notes, ...how } = consolidate(p.notes, page, { usual, noteName });
  return { ...p, notes, evidence: { ...p.evidence, notes: { ...p.evidence.notes, pyramid: "official", official: how } } };
});
// Last, the reference site: it confirms and completes what we have, then adds the perfumes we lack.
const ref = applyReference(merged, reference, vocabularyOf(counts, noteName), usual);
merged = [...ref.perfumes, ...ref.added];
// Whatever the sources, a perfume ends with one list, and with a pyramid: our estimate where nobody gives one.
const likely = likelyTier(perfumes);
for (const p of merged) {
  const { notes, placed, left_out } = settle(p.notes, usual, noteName);
  const guess = estimate(notes, likely);
  p.notes = guess.notes;
  if (guess.estimated) { p.notes_estimated = true; p.evidence.notes = { ...p.evidence.notes, pyramid: "estimated" }; }
  if (placed.length || left_out.length) p.evidence.notes = { ...p.evidence.notes, settled: { placed, left_out } };
}
assignSlugs(merged);
merged = merged.map(({ _slug, ...p }) => ({ ...p, slug: _slug }));
fs.writeFileSync(path.join(outDir, "catalogue.json"), JSON.stringify(merged, null, 1));
const summary = report({ before: perfumes, after: merged, brand: { ...brand, twice: b.twice, records: known }, added, ref, frag: { ...frag, records: fragrantica }, shop: { records: shops, matched: shopMatches.flatMap((m) => m.matched), ambiguous: shopMatches.flatMap((m) => m.ambiguous) }, skipped, cleanPerfumers });
fs.writeFileSync(path.join(outDir, "report.md"), summary);
console.log(summary.split("\n## ")[0]);
