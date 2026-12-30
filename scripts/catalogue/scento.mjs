// Adds the perfumes we lack from Scento's open dataset (https://huggingface.co/datasets/scento/perfume-database, CC BY 4.0).
// Usage: bun scripts/catalogue/scento.mjs <perfumes.jsonl> <catalogue.json> <out.json>
// Only the downloaded file is used: Scento's terms forbid crawling its site and copying its API to rebuild a catalogue.
// A perfume we already have is never changed. The licence asks for a credit, so each new one carries `credit_url`, which its
// page shows. The dataset has no pictures and doesn't say what's still sold, so catalogue/complete.mjs holds every new one
// back until it gets a bottle photo from its brand's own site. It never writes to the database.
import fs from "node:fs";
import { allNotes } from "./compare.mjs";
import { strengths } from "./estimate.mjs";
import { matchRecords } from "./match.mjs";
import { estimate, likelyTier, materialOf, PYRAMID, saysOrigin, settle, usualTier } from "./notes.mjs";
import { vocabularyOf } from "./reference.mjs";
import { assignSlugs } from "./slugs.mjs";
import { cleanPerfumers, concentrationOf, noteNames, plain } from "./standardize.mjs";
import { wordFor } from "./add.mjs";

const accordMap = JSON.parse(fs.readFileSync(new URL("../../src/lib/catalog/accord-map.json", import.meta.url), "utf8"));
// Houses it writes another way than the catalogue does.
const HOUSES = { "Jo Malone London": "Jo Malone", "Kilian Paris": "By Kilian", "Frédéric Malle": "Éditions de Parfums Frédéric Malle", "Maison Margiela Fragrances": "Maison Margiela" };

/** One line of the dataset in the shape matchRecords compares. */
export const readRow = (row) => ({
  house: HOUSES[row.house] ?? row.house, name: row.name.replace(/[\s:;,-]+$/, ""), concentration: concentrationOf(row.concentration), year: Number(row.year) || null,
  perfumers: cleanPerfumers(row.perfumers), url: row.url,
  notes: { top: row.top_notes ?? [], heart: row.heart_notes ?? [], base: row.base_notes ?? [], unstructured: row.top_notes?.length || row.heart_notes?.length || row.base_notes?.length ? [] : row.notes ?? [] },
});

/** Accords worked out from the notes, by the same rules as /add-brand: the five strongest families. */
function accordsFrom(p) {
  const notes = PYRAMID.flatMap((tier) => p.notes[tier].map((name) => ({ name, tier })));
  const list = notes.length ? notes : p.notes.unstructured.map((name) => ({ name, tier: "heart" }));
  const because = Map.groupBy(list, ({ name }) => accordMap.notes.find(([keyword]) => name.toLowerCase().includes(keyword))?.[1]);
  because.delete(undefined);
  return strengths({ name: p.name, notes: list, accords: [...because].map(([family, from]) => ({ family, because: from.map((n) => n.name) })) }).slice(0, accordMap.strengthByRank.length);
}

// Words that come and go in a name: "Libre Intense" is our "Libre Eau de Parfum Intense", and "Noir 29" our "Thé Noir 29".
const LOOSE = /\b(eau de (parfum|toilette|cologne)|extrait de parfum|and|the|le|la|les|l|pour|homme|femme)\b/g;
const looseKey = (p) => `${plain(p.house)}|${plain(`${p.name} ${p.concentration ?? ""}`).replace(LOOSE, " ").split(" ").filter(Boolean).sort().join(" ")}`;

/** The catalogue's most used name for each material, so its "Mandarin" joins our "Mandarin orange" on one note page. */
function commonNames(counts) {
  const best = new Map();
  for (const [name, n] of counts) { if (saysOrigin(name)) continue; const k = materialOf(name); if (!(best.get(k)?.n >= n)) best.set(k, { name, n }); }
  return (name) => best.get(materialOf(name))?.name ?? name;
}

/** The catalogue with the dataset's new perfumes after it, and what became of the rest. */
export function addScento(perfumes, rows) {
  const known = perfumes.filter((p) => p.product_kind !== "ancillary" && p.name && p.house);
  const counts = new Map();
  for (const p of known) for (const n of allNotes(p)) counts.set(n, (counts.get(n) ?? 0) + 1);
  const noteName = noteNames(counts), nameOf = vocabularyOf(counts, noteName), common = commonNames(counts), usual = usualTier(known), likely = likelyTier(known);
  const houses = new Map(known.map((p) => [plain(p.house), p.house]));
  const { matched, ambiguous, unknown } = matchRecords(known, rows.map(readRow));
  const loose = Map.groupBy(known, looseKey), near = unknown.filter((r) => loose.has(looseKey(r)));
  ambiguous.push(...near.map((record) => ({ record, candidates: loose.get(looseKey(record)) })));
  const people = new Map(known.flatMap((p) => p.perfumers ?? []).map((n) => [plain(n), n]));
  const added = unknown.filter((r) => !near.includes(r)).map((r) => {
    const named = Object.fromEntries(Object.entries(r.notes).map(([tier, list]) => [tier, [...new Set(list.map(nameOf).filter(Boolean).map(common))]]));
    const { notes, estimated } = estimate(settle(named, usual, noteName).notes, likely);
    const accords = accordsFrom({ name: r.name, notes }), from = { from: "scento", agree: [] };
    return {
      source: "scento", source_url: r.url, credit_url: r.url, name: r.name, house: houses.get(plain(r.house)) ?? r.house, year: r.year, concentration: r.concentration, gender: null,
      perfumers: r.perfumers.map((n) => people.get(plain(n)) ?? n), notes, ...(estimated && { notes_estimated: true }),
      accords: accords.map((a) => wordFor(a.family)), accord_strengths: accords.map((a) => a.strength), ratings: {}, sizes_ml: [],
      evidence: { concentration: from, year: from, perfumers: from, notes: { from: "scento", ...(estimated && { pyramid: "estimated" }) }, accords: { from: "scento", worked_out: true } },
    };
  });
  // Slugs come from house, name and strength. Ours are settled first, so no page we have changes its address.
  const taken = new Set(perfumes.map((p) => p.slug).filter(Boolean));
  assignSlugs(added);
  const clash = added.filter((p) => taken.has(p._slug)), fresh = added.filter((p) => !taken.has(p._slug)).map(({ _slug, ...p }) => ({ ...p, slug: _slug }));
  return { perfumes: [...perfumes, ...fresh], added: fresh, matched, ambiguous, clash };
}

if (import.meta.main) {
  const [dataset, cataloguePath, out] = process.argv.slice(2);
  if (!out) throw new Error("usage: bun scripts/catalogue/scento.mjs <perfumes.jsonl> <catalogue.json> <out.json>");
  const rows = fs.readFileSync(dataset, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const before = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
  if (before.some((p) => p.source === "scento")) throw new Error("this catalogue already has Scento's perfumes: start from the one before");
  const { perfumes, added, matched, ambiguous, clash } = addScento(before, rows);
  fs.writeFileSync(out, JSON.stringify(perfumes, null, 1));
  console.log(`${rows.length} in the dataset: ${added.length} added from ${new Set(added.map((p) => p.house)).size} houses, ${matched.length} we already had, left as they are`);
  for (const { record, candidates } of ambiguous) console.log(`not sure, so left out: ${record.house} ${record.name} (could be ${candidates.map((c) => `${c.name} ${c.concentration ?? ""}`.trim()).join(", ")})`);
  for (const p of clash) console.log(`same address as one we have, so left out: ${p.house} ${p.name}`);
}
