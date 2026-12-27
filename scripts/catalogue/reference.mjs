// Reads Osmetheca, a perfume reference site with a documented page per perfume, from the facts each page
// states. Only facts are kept, never its texts. Its terms ask for a visible credit
// and a link, so every perfume that uses it carries `credit_url`, which the site's perfume page shows.
import { decode, first, text } from "./html.mjs";
import { Refused } from "./fetch.mjs";
import { accordsOf } from "./add.mjs";
import { allNotes } from "./compare.mjs";
import { matchRecords } from "./match.mjs";
import { cleanPerfumers, concentrationOf, noteCore, plain, sameNote } from "./standardize.mjs";

const INDEX = "https://osmetheca.be/en/perfumes/index.html";
const TIERS = { Top: "top", Heart: "heart", Base: "base" };
// "Top (15 to 30 min)" is a top; Ormonde Jayne writes top and base as "Head" and "Soul".
const tierOf = (label) => (/^(top|head|opening)\b/i.test(label) ? "top" : /^heart\b/i.test(label) ? "heart" : /^(base|soul)\b/i.test(label) ? "base" : "unstructured");
const jsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });

// "Luminous citrus" is citrus; "Fruity facets" and "Balsamic warmth" are impressions, not notes.
const MOOD = /^(luminous|bright|sparkling|fresh|soft|warm|sunlit|radiant|deep|dark|light|dry|creamy|clean|natural|discreet|rich|dense) /i;
const IMPRESSION = /\b(facets?|warmth|effect|impression|sensation|trail|drydown|signature|structure|texture|freshness|undertones?|background)$/i;
export function notesIn(value) {
  const found = decode(value ?? "").replace(/&middot;/g, "·").replace(/\([^)]*\)/g, " ").split(/·|,|;|\s+and\s+/).map((n) => n.replace(/\s+/g, " ").trim())
    .filter((n) => n && !IMPRESSION.test(n))
    .map((n) => n.replace(MOOD, "").replace(/ (accord|absolute|essence|oil|heart|base)$/i, "").trim())
    .filter((n) => n && n.split(" ").length <= 4);
  return [...new Set(found.map((n) => n[0].toUpperCase() + n.slice(1)))];
}
// Lines and earlier owners it writes with the house's name.
const HOUSES = { "Chanel Les Exclusifs": "Chanel", "Serge Lutens (originally Shiseido)": "Serge Lutens", "Guerlain L'Art & La Matière": "Guerlain", "Guerlain L’Art & La Matière": "Guerlain" };
// Perfumes it calls by a shorter name than the catalogue does.
const NAMES = { "Creed Tabarome": "Tabarome Millésime" };
/** The strength a page is about: the only one it names, else unknown. */
function strengthIn(stated) {
  const direct = concentrationOf(stated.split(/[,(/;.]/)[0].trim());
  if (direct) return direct;
  const named = [...new Set([...stated.matchAll(/extrait de parfum|extrait|eau de parfum|eau de toilette|eau de cologne/gi)].map((m) => concentrationOf(m[0])))];
  return named.length === 1 ? named[0] : null;
}
const genderIn = (audience) => (/unisex|without gender|gender-?neutral|all genders|mixed|shared/i.test(audience) ? "unisex" : /\bwom[ae]n\b|feminine/i.test(audience) ? (/\bm[ae]n\b|masculine/i.test(audience) ? "unisex" : "women") : /\bm[ae]n\b|masculine/i.test(audience) ? "men" : null);
const nobody = /unknown|undisclosed|not disclosed|not credited|uncredited|in-house|house creation|house team|^n\/a$|^[-–—]$/i;

/** Who composed it: the linked names, up to any mention of who directed or whose house it is. */
function peopleIn(cell, stated) {
  const credit = cell.split(/under the|creative direct|founder|for the house/i)[0];
  const linked = [...credit.matchAll(/<a[^>]*\/perfumers\/[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1]));
  const names = linked.length ? linked : [stated ?? ""].flatMap((v) => v.split(/,| and | & /)).map((n) => decode(n).trim()).filter((n) => /^\p{Lu}[\p{L}.'’-]*( \p{L}[\p{L}.'’-]*){1,3}$/u.test(n));
  return cleanPerfumers(names.filter((n) => !nobody.test(n)));
}

export function parsePerfume(html, url) {
  const name = text(first(/<h1[^>]*>([\s\S]*?)<\/h1>/, html) ?? "");
  const hero = Object.fromEntries([...html.matchAll(/<div><span>([^<]+)<\/span>\s*(?:&middot;|·)\s*([\s\S]*?)<\/div>/g)].map((m) => [m[1], text(m[2])]));
  if (!name || !hero.Year && !hero.House && !hero.Family) return null;
  const cells = Object.fromEntries([...html.matchAll(/signature-cell-label">([\s\S]*?)<\/div><div class="signature-cell-content">([\s\S]*?)<\/div>/g)].map((m) => [text(m[1]), m[2]]));
  const things = jsonLd(html).flatMap((d) => [d, d?.about].flat()).filter(Boolean);
  const facts = Object.fromEntries(things.flatMap((t) => t.additionalProperty ?? []).map((p) => [p.name, p.value]));
  const house = hero.House ?? decode(things.find((t) => t.producer)?.producer?.name ?? ""), audience = text(cells.Audience ?? "");
  const strength = text(cells.Concentration ?? "") || facts.Concentration || "";
  const notes = { top: [], heart: [], base: [], unstructured: [] };
  // Some compositions aren't a pyramid ("Subject", "Palette"): those notes have no tier.
  for (const [, label, row] of html.matchAll(/class="pyramid-row-label">([\s\S]*?)<\/div>([\s\S]*?)(?=class="pyramid-row-label"|<\/section>)/g)) {
    const names = [...row.matchAll(/class="pyramid-row-note-name">([\s\S]*?)<\/span>/g)].flatMap((m) => notesIn(text(m[1])));
    const list = notes[tierOf(text(label))];
    list.push(...names.filter((n) => !list.includes(n)));
  }
  if (!allNotes({ notes }).length) for (const [label, tier] of Object.entries(TIERS)) notes[tier] = notesIn(facts[label]);
  return {
    house: HOUSES[house] ?? house, name: NAMES[`${house} ${name}`] ?? name, year: Number((hero.Year ?? facts.Year)?.match(/\b(1[789]|20)\d\d\b/)?.[0]) || null,
    concentration: strengthIn(strength),
    perfumers: peopleIn(cells.Perfumer ?? "", facts.Perfumer), gender: genderIn(audience), family: hero.Family ?? facts.Family ?? null, notes, url,
  };
}

export async function readReference(read, log = () => {}) {
  const index = await read(INDEX);
  const urls = [...new Set([...index.matchAll(/https:\/\/osmetheca\.be\/en\/perfumes\/(?!index)[a-z0-9-]+\.html/g)].map((m) => m[0]))];
  const records = [];
  let failed = 0;
  for (const url of urls) {
    try {
      const page = await read(url), facts = page && parsePerfume(page, url);
      if (facts) records.push(facts);
    } catch (e) {
      if (e instanceof Refused || ++failed >= 8) throw e;
    }
  }
  log(`Osmetheca: ${urls.length} pages, ${records.length} perfumes, ${failed} failed`);
  return records;
}

// Whole impressions some houses list as notes. They aren't materials, and no other perfume would share them.
const VAGUE = /^(notes|milky|crystalline|saline|spiced glow|citruses|ambery|green|woody|fruity|spicy|smoky|marine|mineral|floral|chypre|glow|outdoors|breeze|resin|old growth|pollen|clean-air|crystalline woods|subtle woods|.*\bfog|.*\bmusky|musky wood|velvet musks|enigmatic musks|transparent floral|(fruity|tea|spicy) roses|vibrato .*|wax)( notes?)?$/i;
const SPELLINGS = [[/^oak moss$/i, "Oakmoss"], [/^jasmin\b/i, "Jasmine"], [/^g[ua]+iacwood$/i, "Guaiac wood"], [/^opopanax$/i, "Opoponax"], [/^whiskey$/i, "Whisky"], [/^cistus[- ]labdanum$/i, "Labdanum"], [/^tobacco lea(f|ves)$/i, "Tobacco"], [/^animalic /i, ""],
  [/^sweet orange$/i, "Orange"], [/ (petals|resin|accents?|absolute SFE|over-absolute)$/i, ""]];
/** "Black Currant" as "Black currant", keeping places ("Wild Siberian musk") and abbreviations. */
const sentence = (s) => s.split(" ").map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : /(an|ese|ish)$|^\p{Lu}+$/u.test(w) ? w : w.toLowerCase())).join(" ");
/**
 * Gives a note the name the catalogue uses for it, so "Juniper berries" and "Juniper berry" are one note.
 * `counts` says how many perfumes have each name; a note we have never seen keeps its own.
 */
export function vocabularyOf(counts, noteName) {
  const byCore = new Map();
  const core = (n) => [...noteCore(n)].sort().join(" ");
  for (const [name, n] of counts) { const k = core(name), seen = byCore.get(k); if (!seen || n > seen.n) byCore.set(k, { name, n }); }
  return (stated) => {
    const spelt = SPELLINGS.reduce((n, [rx, to]) => n.replace(rx, to), stated), raw = sentence(spelt);
    const direct = noteName(raw);
    if (counts.has(direct)) return direct;
    if (VAGUE.test(raw) || VAGUE.test(stated)) return null;
    return byCore.get(core(raw))?.name ?? noteName(raw.replace(/ notes?$/i, ""));
  };
}

const FIELDS = {
  year: (a, b) => a === b, concentration: (a, b) => (concentrationOf(a) ?? a) === b, gender: (a, b) => a === b,
  perfumers: (a, b) => a.length === b.length && a.every((x) => b.some((y) => plain(x) === plain(y))),
};
// "Griotte" says nothing new next to "Griotte syrup".
const within = (a, b) => {
  const [short, long] = [noteCore(a), noteCore(b)].sort((x, y) => x.size - y.size);
  return short.size > 0 && [...short].every((w) => long.has(w));
};
const empty = (v) => v == null || (Array.isArray(v) && !v.length);

const people = (list) => new Set(list.map(plain));
const contains = (a, b) => [...people(b)].every((n) => people(a).has(n));
/**
 * Adds what the reference page knows to an entry we have. The brand's own answer stands; otherwise the page
 * wins over Parfumo and shops, and the answer it replaced is recorded. Two exceptions: the year stays, because
 * ours is this version's and the page's is often the original launch; and the longer of two credits stays when
 * it includes the shorter.
 */
export function reinforce(perfume, record, noteName = (n) => n) {
  const p = { ...perfume, evidence: { ...perfume.evidence } };
  let used = false;
  for (const [field, same] of Object.entries(FIELDS)) {
    const theirs = record[field];
    if (empty(theirs)) continue;
    if (empty(p[field])) { p[field] = theirs; p.evidence[field] = { from: "osmetheca", agree: [] }; used = true; continue; }
    const e = p.evidence[field] ?? { from: perfume.source, agree: [] };
    if (same(p[field], theirs)) { p.evidence[field] = { ...e, agree: [...e.agree, "osmetheca"] }; continue; }
    const keep = e.from === "official" || e.agree.includes("official") || field === "year" || (field === "perfumers" && contains(p[field], theirs));
    if (keep) { p.evidence[field] = { ...e, differ: { ...e.differ, osmetheca: theirs } }; continue; }
    p.evidence[field] = { from: "osmetheca", agree: [], differ: { ...e.differ, [e.from]: p[field] } };
    p[field] = theirs; used = true;
  }

  const tiers = ["top", "heart", "base", "unstructured"];
  const theirs = tiers.flatMap((tier) => (record.notes[tier] ?? []).map((n) => ({ tier, name: noteName(n) })).filter((n) => n.name));
  if (theirs.length) {
    const ours = tiers.flatMap((tier) => (p.notes?.[tier] ?? []).map((name) => ({ tier, name })));
    const confirms = ours.filter((n) => theirs.some((t) => sameNote(t.name, n.name)));
    // A note both lists have takes the page's tier, unless the page gives it none.
    const tierFor = (n) => { const tiersOf = theirs.filter((t) => sameNote(t.name, n.name) && t.tier !== "unstructured").map((t) => t.tier); return !tiersOf.length || tiersOf.includes(n.tier) ? n.tier : tiersOf[0]; };
    const all = ours.map((n) => ({ ...n, tier: tierFor(n) })), moved = all.some((n, i) => n.tier !== ours[i].tier);
    const adds = [];
    for (const t of theirs) if (!all.some((n) => sameNote(n.name, t.name) || within(n.name, t.name))) { all.push(t); adds.push(t.name); }
    p.notes = Object.fromEntries(tiers.map((tier) => [tier, [...new Set(all.filter((n) => n.tier === tier).map((n) => n.name))]]));
    p.evidence.notes = { ...(ours.length ? perfume.evidence?.notes : { from: "osmetheca" }), osmetheca: { confirms: confirms.map((n) => n.name), adds } };
    if (adds.length || moved) used = true;
  }
  if (!p.accords?.length) {
    p.accords = accordsOf(record.family, allNotes(p));
    if (p.accords.length) { p.evidence.accords = { from: "osmetheca", worked_out: true }; used = true; }
  }
  return used ? { ...p, credit_url: record.url } : p;
}

/** Reinforces the entries the records are about and makes new ones for the rest. */
export function applyReference(perfumes, stated, noteName) {
  // One person, one spelling: "Pierre Négrin" takes the name the catalogue already has.
  const people = new Map();
  for (const n of perfumes.flatMap((p) => p.perfumers ?? [])) if (!people.has(plain(n))) people.set(plain(n), n);
  const records = stated.map((r) => ({ ...r, perfumers: cleanPerfumers(r.perfumers).map((n) => people.get(plain(n)) ?? n) }));
  const first = matchRecords(perfumes, records);
  const matched = [...first.matched], ambiguous = [];
  // Two strengths of one name: the year may tell which one the page is about.
  for (const a of first.ambiguous) {
    const sameYear = a.candidates.filter((c) => c.year && c.year === a.record.year);
    if (sameYear.length === 1 && !(a.record.concentration && sameYear[0].concentration)) matched.push({ perfume: sameYear[0], record: a.record });
    else ambiguous.push(a);
  }
  const byPerfume = new Map();
  for (const { perfume, record } of matched) if (!byPerfume.has(perfume)) byPerfume.set(perfume, record);
  const names = new Map(perfumes.map((p) => [plain(p.house), p.house]));
  const added = first.unknown.map((r) => {
    const blank = { source: "osmetheca", source_url: r.url, name: r.name, house: names.get(plain(r.house)) ?? r.house, year: null, concentration: null, gender: null, perfumers: [], notes: {}, accords: [], ratings: {}, evidence: {} };
    return { ...reinforce(blank, r, noteName), credit_url: r.url };
  });
  return { perfumes: perfumes.map((p) => (byPerfume.has(p) ? reinforce(p, byPerfume.get(p), noteName) : p)), added, matched, ambiguous };
}
