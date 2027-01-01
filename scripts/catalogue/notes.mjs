// Turns what several sources say about a perfume's notes into one list that reads as one composition: a pyramid, or
// a plain list when nobody gives a pyramid, never both, with each material in it once.
import { noteCore, plain, sameNote } from "./standardize.mjs";

export const PYRAMID = ["top", "heart", "base"];
export const TIERS = [...PYRAMID, "unstructured"];
const entries = (notes) => TIERS.flatMap((tier) => (notes?.[tier] ?? []).map((name) => ({ tier, name })));
const lists = (all) => Object.fromEntries(TIERS.map((t) => [t, [...new Set(all.filter((n) => n.tier === t).map((n) => n.name))]]));

// ---------- when two names are one material ----------
// Where it grew or how it was extracted. A variety ("Damask rose", "May rose") or a part ("Fig leaf") is more than that.
const ORIGINS = new Set(("absolute extract essence resin oil orpur organic of from india indian indonesia indonesian java singapore madagascar venezuela venezuelan calabria calabrian italy italian france french haiti haitian " +
  "bourbon australia australian egypt egyptian bulgaria bulgarian turkey turkish morocco moroccan ceylon ceylonese laos laotian siam somalia somali virginia atlas sicily sicilian florence florentine provence " +
  "provencal grasse spain spanish china chinese brazil brazilian tunisia tunisian japan japanese tahiti tahitian caribbean philippine comorian new caledonian sri lankan madagascan american omani sumatran andalusian peruvian argentinian paraguayan greek finnish nigerian nepalese croatian bangladeshi balkan jamaican ecuadorian malaysian cambodian thai singaporean iranian guatemalan zanzibari amalfi assam belgian bornean burmese tarakan buaya siberian mediterranean mysore mexican vietnamese").split(" "));
const PHRASES = [[/\b(may rose|rose de mai|rosa centifolia|centifolia rose|rose centifolia)\b/, "mayrose rose"], [/\b(damascena rose|rose damascena|rosa damascena)\b/, "damask rose"], [/\b(cistus labdanum|labdanum cistus)\b/, "labdanum"],
  [/\bjasminum\b|\bjasmin\b/, "jasmine"], [/\blemon vervain\b|\bverbena\b/, "vervain"], [/\bimmortelle\b/, "everlasting flower"], [/\blentisk\b/, "mastic"], [/\banise\b/, "aniseed"], [/\bambro(xide|x)\b/, "ambroxan"], [/\blavandin\b|\btrue lavender\b/, "lavender"],
  [/\bcedarwood\b|\bcedar wood\b/, "cedar"], [/\b(incense|olibanum)\b/, "frankincense"], [/\boud wood\b|\bagarwood\b/, "oud"], [/\borris\b/, "iris"], [/\bmandarin( orange)?\b|\btangerine\b/, "mandarin"], [/\bmusks\b/, "musk"], [/\bmarine\b/, "sea"], [/\bcashmere woods\b/, "cashmere wood"], [/\bkaro karounde flower\b/, "karo karounde"], [/\b(smoky )?lapsang souchong( tea)?\b/, "lapsang souchong"], [/\bambery woods\b/, "amberwood"]];
/** The material a name stands for: "Brazilian tonka bean" and "Venezuelan tonka bean" are both "bean tonka". */
export function materialOf(name) {
  const words = PHRASES.reduce((n, [rx, to]) => n.replace(rx, to), plain(name)).split(" ");
  const telling = words.filter((w) => !ORIGINS.has(w));
  return [...new Set(telling.length ? telling : words)].sort().join(" ");
}
// A word that makes it another note: "Orange blossom" isn't a kind of orange.
const ANOTHER = new Set("blossom flower leaf wood milk water liqueur prickly star mock honey smoke lime".split(" "));
/** Whether one name is only a more exact version of the other: "Suede" and "Black suede". */
function kindOf(a, b) {
  const [short, long] = [materialOf(a).split(" "), materialOf(b).split(" ")].sort((x, y) => x.length - y.length);
  return short.every((w) => long.includes(w)) && !long.some((w) => !short.includes(w) && ANOTHER.has(w));
}
const PARTS = (name) => materialOf(name).split(" ").filter((w) => ANOTHER.has(w)).join(" ");
const sameMaterial = [(a, b) => materialOf(a) === materialOf(b), (a, b) => PARTS(a) === PARTS(b) && sameNote(a, b), kindOf];

// Whole families, not notes. They say nothing once a list has real materials in it.
export const UMBRELLA = /^((woody|fruity|floral|spicy|citrus|musky|green|balsamic|aromatic|powdery|mineral|earthy|solar|animalic|aquatic|sweet) notes?|woods|spices|resins|herbs|blossoms|white flowers|citrus fruits|flowers|fruits|solar note)$/i;

/** One name for several of the same material: the exact one, or the plain one when they come from different places. */
function nameFor(names, noteName) {
  const distinct = [...new Map(names.map((n) => [plain(n), n])).values()];
  if (distinct.length === 1) return distinct[0];
  const bare = (n) => n.split(" ").filter((w) => !ORIGINS.has(plain(w))).join(" ");
  const exact = distinct.filter((n) => plain(bare(n)) !== plain(n));
  if (exact.length === 1) return exact[0];
  const name = exact.length ? bare(exact[0]) : distinct[0];
  return noteName(name[0].toUpperCase() + name.slice(1)) ?? distinct[0];
}
/** Joins the same material listed twice in one tier. */
function joinTwins(all, noteName) {
  const groups = new Map();
  for (const n of all) { const k = `${n.tier}|${materialOf(n.name)}`; groups.set(k, [...(groups.get(k) ?? []), n]); }
  return [...groups.values()].map((g) => ({ tier: g[0].tier, name: nameFor(g.map((n) => n.name), noteName) }));
}

// ---------- where a note without a tier belongs ----------
// Rare notes that only ever anchor a perfume: woods, resins, leathers, and the ambery and musky synthetics.
const ANCHOR = /(wood|woods|balsam|resin|leather|oud|musk|cetalox|helvetolide|muscenone)$|^(ambr[oae]|iso e)/;
/**
 * Returns a function that says in which tier a note usually is, from every pyramid in the catalogue, or null when
 * it's rare or found everywhere. Tonka bean is a base in nine pyramids out of ten; rose isn't that clear.
 */
export function usualTier(perfumes, { least = 3, share = 0.5 } = {}) {
  const exact = new Map(), broad = new Map();
  const count = (map, key, tier) => { const c = map.get(key) ?? { top: 0, heart: 0, base: 0 }; c[tier]++; map.set(key, c); };
  const broadKey = (name) => [...noteCore(name)].sort().join(" ");
  for (const p of perfumes) for (const { tier, name } of entries(p.notes)) if (tier !== "unstructured") { count(exact, materialOf(name), tier); count(broad, broadKey(name), tier); }
  const clear = (c) => {
    if (!c) return null;
    const total = c.top + c.heart + c.base, best = PYRAMID.reduce((a, b) => (c[b] > c[a] ? b : a));
    return total >= least && c[best] / total >= share ? best : null;
  };
  return (name) => clear(exact.get(materialOf(name))) ?? clear(broad.get(broadKey(name))) ?? (ANCHOR.test(plain(name)) ? "base" : null);
}

// Materials the catalogue rarely has, by what they are: they last longest on the skin.
const LASTING = /\b(vanill\w*|gurjun|copaiba|copal|gum|tar|balm|moss\w*|lichen|birch tar|isobutylquinoline|rockrose|suederal)\b/;
/**
 * Always answers, for a list with no pyramid at all. Tries the tier a note is usually in, then where it was even once,
 * then where other notes with a word in common are ("Vanilla cream" follows vanilla). The heart is the last guess: it's never far off.
 */
export function likelyTier(perfumes) {
  const clear = usualTier(perfumes), ever = usualTier(perfumes, { least: 1, share: 0 });
  const words = new Map();
  for (const p of perfumes) for (const { tier, name } of entries(p.notes)) if (tier !== "unstructured")
    for (const w of materialOf(name).split(" ")) { const c = words.get(w) ?? { top: 0, heart: 0, base: 0 }; c[tier]++; words.set(w, c); }
  const byWords = (name) => {
    const sum = { top: 0, heart: 0, base: 0 };
    for (const w of materialOf(name).split(" ")) for (const t of PYRAMID) sum[t] += words.get(w)?.[t] ?? 0;
    const best = PYRAMID.reduce((a, b) => (sum[b] > sum[a] ? b : a));
    return sum[best] ? best : null;
  };
  return (name) => clear(name) ?? (LASTING.test(plain(name)) ? "base" : null) ?? ever(name) ?? byWords(name) ?? "heart";
}

/**
 * A pyramid for a perfume nobody gives one for: each note goes where it most likely is. It's our estimate, so the
 * answer says so (`estimated`) and the site shows it. A list that would fill a single tier stays a list: "Base: vanilla,
 * amber, musk" says no more than the names, and moving one up to fill the gap would be made up.
 */
export function estimate(notes, likely) {
  const all = entries(notes);
  if (!all.length || all.some((n) => n.tier !== "unstructured")) return { notes, estimated: false };
  const real = all.filter((n) => !UMBRELLA.test(n.name));
  const placed = (real.length >= 3 ? real : all).map(({ name }) => ({ name, tier: likely(name) }));
  return new Set(placed.map((n) => n.tier)).size > 1 ? { notes: lists(placed), estimated: true } : { notes, estimated: false };
}

/** The brand's own pyramid, if its page has one with every tier, in the shape of a perfume's notes. */
export function brandPyramid(official, noteName = (n) => n) {
  const notes = lists((official?.key_notes ?? []).map((name, i) => ({ name: noteName(name), tier: official.key_tiers?.[i] })).filter((n) => PYRAMID.includes(n.tier)));
  return PYRAMID.every((t) => notes[t].length) ? notes : null;
}

/** A source that repeats a note in several tiers: it stays once, where it usually is or else where it came first. */
function once(all, usual) {
  const kept = [];
  for (const n of all) {
    const twin = kept.find((x) => materialOf(x.name) === materialOf(n.name));
    if (!twin) kept.push({ ...n });
    else if (usual(n.name) === n.tier) twin.tier = n.tier;
  }
  return kept;
}

/**
 * One list from one source's notes. Notes left outside a pyramid go where they usually are; what is only a family, is
 * already in the pyramid, or has no usual place is left out. Returns the notes, and what was placed and left out.
 */
export function settle(notes, usual = () => null, noteName = (n) => n) {
  let all = joinTwins(entries(notes), noteName);
  const placed = [], left_out = [];
  if (all.some((n) => n.tier === "unstructured") && all.some((n) => n.tier !== "unstructured")) {
    const pyramid = all.filter((n) => n.tier !== "unstructured");
    for (const { name } of all.filter((n) => n.tier === "unstructured")) {
      const tier = UMBRELLA.test(name) || pyramid.some((n) => sameMaterial.some((same) => same(n.name, name))) ? null : usual(name);
      if (tier) { pyramid.push({ tier, name }); placed.push(name); } else left_out.push(name);
    }
    all = joinTwins(pyramid, noteName);
  }
  return { notes: lists(all), placed, left_out };
}

/**
 * One list from two sources. `page` is the one believed: its pyramid is the shape of the answer. `ours` gives the
 * exact names ("Siam benzoin" for its "Benzoin") and the materials it lacks. Two pyramids of one perfume are two
 * opinions, not one longer list: the fuller one is used, with only what another source confirms from the other.
 */
export function consolidate(ours, page, { usual = () => null, noteName = (n) => n, confirmed = () => false } = {}) {
  const mine = entries(ours), stated = entries(page), tiered = (l) => l.some((n) => n.tier !== "unstructured");
  if (!mine.length || !stated.length) return { ...settle(stated.length ? lists(once(tiered(stated) ? [...stated.filter((n) => n.tier !== "unstructured"), ...stated.filter((n) => n.tier === "unstructured" && !stated.some((x) => x !== n && x.tier !== "unstructured" && materialOf(x.name) === materialOf(n.name)))] : stated, usual)) : ours, usual, noteName), confirms: [], adds: stated.map((n) => n.name) };
  const match = (n, list) => { for (const same of sameMaterial) { const free = list.find((s) => !s.names.length && same(s.name, n.name)) ?? list.find((s) => same(s.name, n.name)); if (free) return free; } return null; };

  // We have a pyramid and the page has only a list, or a thinner pyramid: ours is the better answer, and the page confirms it.
  const pyramid = (l) => l.filter((n) => n.tier !== "unstructured").length;
  if (tiered(mine) && (!tiered(stated) || pyramid(mine) > pyramid(stated))) {
    const seen = stated.map((s) => ({ ...s, names: [] }));
    return { ...settle(ours, usual, noteName), confirms: mine.filter((n) => match(n, seen)).map((n) => n.name), adds: [] };
  }
  // A page that has a pyramid and a list beside it says the same thing twice; the pyramid is the one to follow.
  const spine = once(stated.filter((n) => !tiered(stated) || n.tier !== "unstructured"), usual).map((n) => ({ ...n, names: [] }));
  const confirms = [], rest = [], left_out = [];
  // Exact names first, so "Fig leaf" finds "Fig leaf" before "Fig" can take it.
  const byCloseness = mine.map((n) => ({ n, rank: sameMaterial.findIndex((same) => spine.some((s) => same(s.name, n.name))) })).sort((a, b) => (a.rank < 0 ? 9 : a.rank) - (b.rank < 0 ? 9 : b.rank));
  for (const { n, rank } of byCloseness) {
    const s = rank < 0 ? null : match(n, spine);
    if (!s) { rest.push(n); continue; }
    confirms.push(n.name);
    if (!s.names.length || materialOf(s.names[0]) === materialOf(n.name)) s.names.push(n.name);
    else if (!kindOf(s.names[0], n.name)) rest.push({ ...n, beside: s.tier });   // "May rose" beside "Damask rose"
  }
  const words = (n) => materialOf(n).split(" ").length;
  const all = spine.map((s) => ({ tier: s.tier, name: s.names.length && words(s.names[0]) >= words(s.name) ? nameFor(s.names, noteName) : s.name }));
  const adds = spine.filter((s) => !s.names.length).map((s) => s.name), placed = [];
  for (const n of rest) {
    if (UMBRELLA.test(n.name) || (tiered(mine) && !confirmed(n.name))) { left_out.push(n.name); continue; }
    const tier = n.tier !== "unstructured" ? n.tier : tiered(spine) ? n.beside ?? usual(n.name) : "unstructured";
    if (!tier) { left_out.push(n.name); continue; }
    if (tier !== n.tier) placed.push(n.name);
    all.push({ tier, name: n.name });
  }
  const real = all.filter((n) => !UMBRELLA.test(n.name));
  const kept = real.length >= 3 ? real : all;
  return { notes: lists(joinTwins(kept, noteName)), confirms, adds: adds.filter((n) => kept.some((k) => k.name === n)), placed, left_out };
}
