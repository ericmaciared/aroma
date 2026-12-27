// Builds the catalogue: brand sites, Parfumo and Fragrantica, compared, cleaned and ready to load.
// Usage: bun scripts/catalogue/run.mjs <catalogue.json> <out-dir> [--houses "Diptyque,Creed"] [--import fragrantica=<file.json>] [--offline]
//   <catalogue.json>   the Parfumo export we already have
//   --houses           read only these brands' sites (default: every open one with a reader)
//   --import           a licensed export in the catalogue's own record format (see README)
//   --offline          no brand sites, only comparison and clean-up
// Writes <out-dir>/catalogue.json, which scripts/load-catalogue.mjs loads, and <out-dir>/report.md.
// It never writes to the database. Pages are cached in <out-dir>/cache, so a stopped run carries on.
import fs from "node:fs";
import path from "node:path";
import { allNotes, mergePerfume } from "./compare.mjs";
import { createReader, Refused } from "./fetch.mjs";
import { matchRecords } from "./match.mjs";
import { readBrand } from "./official.mjs";
import { SOURCES, mayRead } from "./sources.mjs";
import { assignSlugs } from "./slugs.mjs";
import { cleanPerfumers, noteNames } from "./standardize.mjs";
import { report } from "./report.mjs";

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const houses = option("--houses")?.split(",").map((h) => h.trim());
const imported = option("--import");
const offline = args.includes("--offline");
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

let official = [];
const skipped = [];
if (!offline) {
  const read = createReader(path.join(outDir, "cache"));
  const wanted = Object.entries(SOURCES).filter(([house, s]) => s.reader && mayRead(s) && (!houses || houses.includes(house)));
  // Different sites at once; within a site, one page at a time.
  const results = await Promise.allSettled(wanted.map(([house, s]) => readBrand(house, s.reader, read, { vocabulary }, console.log)));
  results.forEach((r, i) => {
    if (r.status === "fulfilled") official.push(...r.value);
    else if (r.reason instanceof Refused) { skipped.push(`${wanted[i][0]}: ${r.reason.message}`); console.error(skipped.at(-1)); }
    else throw r.reason;
  });
  fs.writeFileSync(path.join(outDir, "official.json"), JSON.stringify(official, null, 1));
}

let fragrantica = [];
if (imported) {
  const [name, file] = imported.split("=");
  if (name !== "fragrantica" || !file) throw new Error("--import takes fragrantica=<file.json>");
  if (!SOURCES.fragrantica.permission) throw new Error("Record Fragrantica's licence as `permission` in sources.mjs before importing its data.");
  fragrantica = JSON.parse(fs.readFileSync(file, "utf8"));
}

const brand = matchRecords(perfumes, official), frag = matchRecords(perfumes, fragrantica);
const byPerfume = ({ matched }) => {
  const map = new Map(), twice = [];
  for (const { perfume, record } of matched) {
    if (map.has(perfume)) twice.push(record);
    else map.set(perfume, record);
  }
  return { map, twice };
};
const b = byPerfume(brand), f = byPerfume(frag);

const merged = perfumes.map((p) => {
  const { _slug, ...record } = mergePerfume(p, { official: b.map.get(p), fragrantica: f.map.get(p) }, noteName);
  return { ...record, slug: _slug };
});
fs.writeFileSync(path.join(outDir, "catalogue.json"), JSON.stringify(merged, null, 1));
const summary = report({ before: perfumes, after: merged, brand: { ...brand, twice: b.twice, records: official }, frag: { ...frag, records: fragrantica }, skipped, cleanPerfumers });
fs.writeFileSync(path.join(outDir, "report.md"), summary);
console.log(summary.split("\n## ")[0]);
