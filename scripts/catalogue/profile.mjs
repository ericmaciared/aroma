// What a finished perfume profile must hold, as code. The same rules in words: .claude/skills/add-brand/guidelines.md.
// Change both together. `BAR` is the part to edit to ask for more or less before a perfume may go on the site.
import fs from "node:fs";
import { wordFor } from "./add.mjs";
import { estimate } from "./estimate.mjs";
import { decode } from "./html.mjs";
import { materialOf, PYRAMID, UMBRELLA } from "./notes.mjs";
import { slug } from "./slugs.mjs";
import { concentrationOf, plain } from "./standardize.mjs";

const json = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const accordMap = json("../../src/lib/catalog/accord-map.json");
const KNOWN_NOTES = new Set(Object.keys(json("../../src/lib/catalog/note-art.json")));
export const FAMILIES = [...new Set(Object.values(accordMap.map))];
export const BAR = { notes: 3, accords: [2, 5], pictureHeight: 750, sharpHeight: 1200 };
const GENDERS = ["women", "men", "unisex"];
// Only people can say these, so a profile may not hold them.
const VOTES_ONLY = ["rating", "ratings", "sillage", "longevity", "votes", "score"];

const familyOf = (note) => accordMap.notes.find(([keyword]) => note.toLowerCase().includes(keyword))?.[1];
const searchable = (html) => ` ${plain(decode(html.replace(/\\u([\da-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))).replace(/<[^>]+>/g, " "))} `;
/** Whether a page really has these words, whatever their accents, capitals and punctuation. */
export const pageSays = (html, words) => !!plain(words) && searchable(html).includes(` ${plain(words)} `);

export const slugOf = (p) => p.slug ?? slug(`${p.house} ${p.name} ${p.concentration?.value ?? ""}`);

/**
 * Checks one profile. `pageOf(url)` gives a page we read, or null. Returns `blocks`, which keep it off the site, and
 * `look`, which a person should look at.
 */
export function checkProfile(p, pageOf) {
  const blocks = [], look = (p.doubts ?? []).map((d) => `doubt: ${d}`);
  /** A fact must quote its page: `said` are the page's own words. */
  const byHand = [];
  const proven = (what, fact) => {
    // Collected by hand by the person who asked, so there's no page of ours to look at. It never claims one.
    if (fact?.by_hand) return void (fact.said && !fact.url ? byHand.push(what) : blocks.push(`${what}: collected by hand, so it needs the file's words and no address`));
    const page = fact?.url && pageOf(fact.url);
    if (!fact?.url || !fact.said) return void blocks.push(`${what}: no source`);
    if (!page) return void blocks.push(`${what}: ${fact.url} was never read`);
    if (!pageSays(page, fact.said)) blocks.push(`${what}: its page doesn't say "${fact.said}"`);
  };

  for (const k of VOTES_ONLY) if (k in p || k in (p.estimates ?? {})) blocks.push(`${k}: only people's votes can fill this`);
  if (!p.name || !p.house) blocks.push("no name or house");
  if (!p.sold) blocks.push("no proof it's still sold"); else proven("still sold", { said: p.name, ...p.sold });

  for (const k of ["concentration", "year", "gender"]) if (p[k]) proven(k, p[k]); else look.push(`${k} not stated`);
  if (p.concentration && !concentrationOf(p.concentration.value)) blocks.push(`concentration: "${p.concentration.value}" isn't a standard one`);
  if (p.gender && !GENDERS.includes(p.gender.value)) blocks.push(`gender: "${p.gender.value}" isn't women, men or unisex`);
  if (p.year && !(Number.isInteger(p.year.value) && p.year.value > 1700 && p.year.value <= new Date().getFullYear() + 1)) blocks.push(`year: ${p.year.value}`);
  for (const x of p.perfumers ?? []) proven(`perfumer ${x.value}`, x);
  if (!p.perfumers?.length) look.push("perfumer not stated");
  if (p.says) proven("the brand's description", p.says);
  if (p.bestseller) { proven("bestseller", p.bestseller); if (!/best.?sell/i.test(p.bestseller.said ?? "")) blocks.push(`bestseller: "${p.bestseller.said}" doesn't say so`); }
  if (p.exclusive) { proven("exclusive", p.exclusive); if (!/exclusiv|\bonly\b|private/i.test(p.exclusive.said ?? "")) blocks.push(`exclusive: "${p.exclusive.said}" doesn't say so`); }

  const notes = p.notes ?? [], seen = new Map();
  if (notes.length < BAR.notes) blocks.push(`only ${notes.length} notes`);
  if (!["stated", "estimated"].includes(p.pyramid)) blocks.push('pyramid must be "stated" or "estimated"');
  if (p.pyramid === "estimated") look.push("notes pyramid is our estimate");
  for (const n of notes) {
    proven(`note ${n.name}`, n);
    if (!PYRAMID.includes(n.tier)) blocks.push(`note ${n.name}: no tier`);
    if (UMBRELLA.test(n.name)) look.push(`note ${n.name}: a family, not a material`);
    if (!KNOWN_NOTES.has(slug(n.name))) look.push(`note ${n.name}: not one of our usual names, so check it`);
    const twin = seen.get(materialOf(n.name));
    if (twin) blocks.push(`note ${n.name}: the same as ${twin}`);
    seen.set(materialOf(n.name), n.name);
  }
  for (const t of PYRAMID) if (!notes.some((n) => n.tier === t)) blocks.push(`no ${t} notes`);

  const accords = p.accords ?? [], names = new Set(notes.map((n) => n.name));
  if (accords.length < BAR.accords[0] || accords.length > BAR.accords[1]) blocks.push(`${accords.length} accords, not ${BAR.accords.join(" to ")}`);
  if (new Set(accords.map((a) => a.family)).size < accords.length) blocks.push("an accord is listed twice");
  for (const a of accords) {
    if (!FAMILIES.includes(a.family)) blocks.push(`accord ${a.family}: not one of the 14`);
    const because = (a.because ?? []).filter((n) => names.has(n));
    if (!because.length) blocks.push(`accord ${a.family}: no note in the pyramid supports it`);
    else if (!because.some((n) => (familyOf(n) ?? a.family) === a.family)) look.push(`accord ${a.family}: an unusual reading of ${because.join(", ")}`);
  }
  // A family with two or more notes that no accord mentions means the picture is lopsided.
  const families = notes.map((n) => familyOf(n.name)).filter(Boolean);
  for (const f of new Set(families)) if (families.filter((x) => x === f).length >= 2 && !accords.some((a) => a.family === f)) look.push(`accords leave out ${f}, which has ${families.filter((x) => x === f).length} notes`);

  const pic = p.picture;
  if (!pic?.url) blocks.push("no picture");
  else {
    const page = pic.by_hand ? null : pageOf(pic.page), file = new URL(pic.url).pathname;
    // A picture the person saved themselves: there's no page of ours to find it on.
    if (pic.by_hand) byHand.push("picture"); else if (!page || !decode(page).replace(/\\+\//g, "/").includes(file)) blocks.push("picture: not on the page it's said to come from");
    if (pic.ok !== true) blocks.push(`picture: ${pic.issues?.join(", ") || "not checked yet"}`);
    if (!pic.height) blocks.push("picture: not downloaded yet");
    else if (pic.height < BAR.pictureHeight) blocks.push(`picture: only ${pic.width}x${pic.height}px`);
    else if (pic.height < BAR.sharpHeight) look.push(`picture: ${pic.width}x${pic.height}px, smaller than we'd like`);
  }
  if (byHand.length) look.push(`from the file collected by hand, not checked on a page: ${byHand.join(", ")}`);
  return { blocks, look };
}

/** The profile as scripts/load-catalogue.mjs takes it. Seasons, gender lean and popularity stay in `estimates`: the site has no place for them yet. */
export function toRecord(p, context) {
  const { accords, ...estimates } = estimate(p, context);
  const notes = { top: [], heart: [], base: [], unstructured: [] };
  for (const n of p.notes) notes[n.tier].push(n.name);
  const urls = [p.sold, p.concentration, p.year, p.gender, ...(p.perfumers ?? []), ...p.notes].map((f) => f?.url).filter(Boolean);
  const credit = urls.find((u) => new URL(u).host === "osmetheca.be");
  return {
    source: "profile", source_url: p.sold.url ?? p.sold.page, sold_url: p.sold.url ?? p.sold.page, slug: slugOf(p), name: p.name, house: p.house, year: p.year?.value ?? null,
    concentration: p.concentration ? concentrationOf(p.concentration.value) : null, gender: p.gender?.value ?? null, perfumers: (p.perfumers ?? []).map((x) => x.value),
    notes, ...(p.pyramid === "estimated" && { notes_estimated: true }), accords: accords.map((a) => wordFor(a.family)), accord_strengths: accords.map((a) => a.strength), ratings: {},
    estimates, ...(credit && { credit_url: credit }),
    image: { origin: "brand_site", page_url: p.picture.page, source_url: p.picture.url, webp_720x900: `images/webp/${slugOf(p)}.webp`, flags: p.picture.issues ?? [] },
  };
}
