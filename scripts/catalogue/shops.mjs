// Readers for shops that sell many houses. Shops often list a full pyramid where a brand gives a few
// key notes, but they copy from each other and from the brand, so compare.mjs counts identical lists once.
// Only pages that could be a perfume we have are read: the product's title is one of our names, or its
// address names one of our houses. The house on the page then has to be ours too.
import { decode, first, locs, text } from "./html.mjs";
import { Refused } from "./fetch.mjs";
import { concentrationOf, plain } from "./standardize.mjs";

const TIERS = { top: "top", head: "top", heart: "heart", middle: "heart", base: "base" };
const COLOUR = /^(.+?)\s*\((pink|black|white|red|green)\b[^)]*\)/i;
// "Bulgarian and Turkish Roses" and "Mysore, Sandalwood" leave a place behind, which isn't a note.
const ORIGIN = /^(bulgarian|turkish|moroccan|indian|egyptian|italian|sicilian|calabrian|haitian|french|indonesian|tunisian|mysore|virginian?)$/i;
/** One entry of a shop's list as a note name, or null: "Pepper (pink/rose)" is "pink Pepper", "Rose (Centifolia)" is "Rose". */
function noteIn(entry) {
  const note = entry.replace(COLOUR, "$2 $1").replace(/\([^)]*\)/g, " ").replace(/[.\s]+$/, "").replace(/\s+/g, " ").trim();
  return !note || ORIGIN.test(note) ? null : note;
}
/** "Top Notes: A, B. Heart Notes: C. Base Notes: D." in text or HTML. */
export function pyramid(html) {
  const notes = { top: [], heart: [], base: [], unstructured: [] };
  const flat = text(html).replace(/\s*\bread (less|more)\s*$/i, "");
  for (const m of flat.matchAll(/\b(top|head|heart|middle|base) notes?\s*:\s*(.*?)(?=\s*\b(?:top|head|heart|middle|base) notes?\s*:|$)/gi)) {
    const tier = TIERS[m[1].toLowerCase()];
    if (notes[tier].length) continue;   // the same list again further down
    // A list ends at its full stop; anything longer than a few words isn't a note.
    // Commas inside brackets don't separate notes.
    const list = m[2].split(/\.(?:\s|$)/)[0].split(/(?:,|;|\band\b|&)(?![^(]*\))/).map(noteIn).filter(Boolean);
    if (list.every((n) => n.split(" ").length <= 5 && !/^(an?|the) /i.test(n))) notes[tier] = [...new Set(list)];
  }
  return notes;
}
const strengthIn = (names) => {
  const found = [...new Set(names.map((n) => concentrationOf(n.replace(/\b\d+(?:[.,]\d+)?\s?ml\b/gi, "").trim())).filter(Boolean))];
  return found.length === 1 ? found[0] : null;   // two strengths on one page: not known which the notes are for
};
const GENDERS = { unisex: "unisex", women: "women", woman: "women", men: "men", man: "men" };

export const SHOPS = {
  "Les Senteurs": {
    host: "www.lessenteurs.com",
    parse(html) {
      const name = first(/<div class="product__title"[^>]*>\s*<h1[^>]*>([\s\S]*?)<\/h1>/, html);
      const list = html.match(/<div class="product__notes[^>]*>([\s\S]*?)<\/div>/)?.[1];
      const house = html.match(/"vendor":"((?:[^"\\]|\\.)*)"/)?.[1];
      if (!name || !house) return null;
      const variants = [...html.matchAll(/"sku":"[^"]*","title":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
      return {
        house: decode(JSON.parse(`"${house}"`)), name, concentration: strengthIn(variants), notes: pyramid(list ?? ""),
        gender: GENDERS[first(/<p class="product__gender[^>]*>([\s\S]*?)<\/p>/, html)?.toLowerCase()] ?? null,
      };
    },
  },
  "Libertine": {
    host: "www.libertineparfumerie.com.au",
    parse(html) {
      const product = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => /"@type":\s*"Product"/.test(s));
      const name = product?.match(/"name":\s*"((?:[^"\\]|\\.)*)"/)?.[1], house = product?.match(/"brand":\s*\{[^}]*"name":\s*"((?:[^"\\]|\\.)*)"/)?.[1];
      if (!name || !house) return null;
      const description = first(/<div class="product-description b2">([\s\S]*?)<div class="tab-content/, html) ?? "";
      return {
        house: decode(JSON.parse(`"${house}"`)), name: decode(JSON.parse(`"${name}"`)), notes: pyramid(description),
        concentration: concentrationOf(html.match(/id="concentration"[^>]*>\s*<p[^>]*>([\s\S]*?)<br/)?.[1]?.trim()), gender: null,
      };
    },
  },
};

const NOT_PERFUME = /sample|discovery|gift|candle|soap|\bset\b|spray-room|travel|trunk|lotion|balm|shower/;
const titleKey = (s) => plain(s).replace(/\b(eau de (parfum|toilette|cologne)|extrait( de parfum)?)\b/g, " ").replace(/\s+/g, " ").trim();
/** The product pages in a sitemap worth reading for this catalogue. */
export function candidates(sitemap, perfumes) {
  const names = new Set(perfumes.map((p) => titleKey(p.name)));
  const houses = [...new Set(perfumes.map((p) => plain(p.house).replace(/ /g, "-")))];
  return [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].flatMap(([, u]) => {
    const [url] = locs(u);
    const title = decode(u.match(/<image:title>([^<]+)/)?.[1] ?? "");
    if (!url?.includes("/products/") || NOT_PERFUME.test(url)) return [];
    return names.has(titleKey(title)) || houses.some((h) => h.length > 4 && url.includes(`/${h}-`)) ? [url] : [];
  });
}

export async function readShop(shop, perfumes, read, log = () => {}) {
  const { host, parse } = SHOPS[shop];
  const maps = locs(await read(`https://${host}/sitemap.xml`)).filter((u) => /\/sitemap_products_\d/.test(u) && new URL(u).pathname.split("/").length === 2);
  const urls = [];
  for (const m of maps) urls.push(...candidates(await read(m), perfumes));
  const ours = new Map(perfumes.map((p) => [plain(p.house), p.house]));
  const records = [];
  let failed = 0;
  for (const url of new Set(urls)) {
    try {
      const page = await read(url), facts = page && parse(page);
      const house = facts && ours.get(plain(facts.house));
      if (house) records.push({ ...facts, house, shop, url });
    } catch (e) {
      if (e instanceof Refused || ++failed >= 8) throw e;
    }
  }
  log(`${shop}: ${new Set(urls).size} pages, ${records.length} perfumes of our houses, ${failed} failed`);
  return records;
}
