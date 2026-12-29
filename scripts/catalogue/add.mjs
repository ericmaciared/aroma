// Turns a brand site's records into catalogue entries, for houses the catalogue doesn't have yet.
import fs from "node:fs";
import { cleanPerfumers, plain } from "./standardize.mjs";

const accordMap = JSON.parse(fs.readFileSync(new URL("../../src/lib/catalog/accord-map.json", import.meta.url), "utf8"));
const FAMILY_WORDS = { amber: "Oriental", chypre: "Chypre", leather: "Leathery", fougere: "Fougère" };
const words = Object.keys(accordMap.map);
// Several words can mean one accord ("Earthy" and "Woody"); these are the plainest.
const PLAIN = ["Woody", "Green", "Gourmand", "Smoky", "Herbal"];
export const wordFor = (family) => [...PLAIN, ...words].find((w) => accordMap.map[w] === family);

/** Accords in the export's words: the scent family the brand states, then what its key notes smell of. */
export function accordsOf(family, notes) {
  const stated = family && (FAMILY_WORDS[plain(family)] ?? words.find((w) => plain(w) === plain(family)));
  const smells = notes.map((n) => wordFor(accordMap.notes.find(([keyword]) => n.toLowerCase().includes(keyword))?.[1]));
  const found = [stated, ...smells].filter(Boolean);
  return found.filter((w, i) => found.findIndex((x) => accordMap.map[x] === accordMap.map[w]) === i);
}

export function newPerfumes(perfumes, official, noteName) {
  const have = new Set(perfumes.map((p) => plain(p.house)));
  return official.filter((r) => !have.has(plain(r.house))).map((r) => {
    const names = (r.key_notes ?? []).map((n) => { const s = noteName(n); return s === n ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; });
    // Tiers are only used when every note has one: half a pyramid would read as a whole one.
    const tiered = names.length > 0 && names.every((_, i) => r.key_tiers?.[i]);
    const notes = { top: [], heart: [], base: [], unstructured: [] };
    names.forEach((n, i) => { const list = notes[tiered ? r.key_tiers[i] : "unstructured"]; if (!list.includes(n)) list.push(n); });
    const accords = accordsOf(r.family, names);
    const from = { from: "official", agree: [] };
    return {
      source: "official", source_url: r.url, official_url: r.url, name: r.name, house: r.house, year: r.year ?? null, concentration: r.concentration ?? null,
      gender: r.gender ?? null, perfumers: cleanPerfumers(r.perfumers), notes, accords, ratings: {}, sizes_ml: r.sizes_ml ?? [], image_url: r.image_url ?? null,
      // key_only: a few notes the brand picks out, not its whole list.
      evidence: { concentration: from, gender: from, perfumers: from, notes: { from: "official", key_only: true }, accords: { from: "official", worked_out: true } },
    };
  });
}
