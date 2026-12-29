// Which perfumes a brand has, from its own sitemaps. Nothing is dropped quietly: every product ends up as a perfume, as
// skipped with the word that ruled it out, or as unsure, for a person or Claude to look at.
import { slug } from "./slugs.mjs";

// Checked first, whole words only. The sizes of a body cream look just like a perfume's.
const RULED_OUT = {
  home: "home|car|interieur|dinterieur|huisparfum|autoparfum|candles?|sticks|diffusers?|incense|room|refills?|detergent|softener|freshener|genie|cartridges?|dog|air|wardrobe|pillowcase|trash",
  body: "shower|bath|body|hands?|hair|shampoo|conditioner|scrub|oil|creams?|lotion|milk|balm|butter|gel|foam|foaming|wash|soap|mist|mask|serum|deodorant|perspirant|deo|sun|spf|tanning|shav\\w*|beard|face|eyes?|lips?|nail|moisturi[sz]er|cleans\\w*|micellar|concentrate|make|pencil|mascara|foundation|gloss|highlighter|wipes|exfoliator|tint|hairspray|refreshing-spray|lipstick|blush|eyeshadow|palette|balms",
  "sets and samples": "set|sets|gift|giftcard|advent|calendar|discovery|sample|samples|trial|duo|bundle|collection-box|surprise|pack|coffret|kit",
  "things to wear or keep": "box|pouch|bag|tray|holder|jar|bowl|cushion|throw|quilt|sheets|duvet|towel|robe|bathrobe|kimono|shorts|shirt|scarf|bracelet|necklace|earrings|hoops|notebook|umbrella|mat|glove|mitt|bottle|glass|book",
};
const PERFUME = /(^|-)(eau|parfum|perfume|edp|edt|cologne|extrait|toilette|travel|\d{2,3}-?ml)(-|$)/;
// Only a perfume has these in its name, so another word there can't rule it out quietly.
const STRENGTH = /(^|-)(edp|edt|eau-de-(parfum|toilette|cologne)|extrait)(-|$)/;
const LOCALE = /^\/([a-z]{2}(?:-[a-z]{2})?)\//i;
const PRODUCT = /\/products?\/|\/p\/|\d{5,}(\.html)?$/;

const name = (url) => slug(decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "").replace(/\.html$/, ""));
/** The scent itself: no size, strength, travel bottle or product number. */
export const scentOf = (url) => name(url).replace(/-?\d{5,}$/, "").replace(/(^|-)(\d{1,3}-?ml|ecom|edp|edt|eau-de-(parfum|toilette|cologne)|extrait-de-parfum|travel)(?=-|$)/g, "").replace(/^-|-$/g, "") || name(url);
export const countryOf = (url) => new URL(url).pathname.match(LOCALE)?.[1].toLowerCase() ?? null;
/** The same product in another country has the same address after the country, or the same number. */
export const productOf = (url) => name(url).match(/\d{5,}$/)?.[0] ?? name(url);
export function ruledOut(url) {
  const words = name(url);
  for (const [why, rx] of Object.entries(RULED_OUT)) { const m = words.match(new RegExp(`(?:^|-)(${rx})(?=-|$)`)); if (m) return { why, word: m[1] }; }
  return null;
}

/** Sorts product addresses into perfumes, unsure ones and skipped ones. `listed` are the addresses its collection pages show now. */
export function sortProducts(urls, listed = []) {
  const all = [...new Set(urls)], products = all.some((u) => PRODUCT.test(new URL(u).pathname)) ? all.filter((u) => PRODUCT.test(new URL(u).pathname)) : all;
  const now = new Set(listed.map(productOf)), byProduct = Map.groupBy(products, productOf), scents = new Map(), skipped = [];
  for (const [id, same] of byProduct) {
    // One country's name is enough to rule it out: the others may be in a language these words don't cover.
    const out = same.map(ruledOut).find(Boolean);
    // A strength in its name, or a place on the perfume pages, is a reason to look twice.
    const doubt = out && out.why !== "sets and samples" && (now.has(id) || same.some((u) => STRENGTH.test(name(u))));
    if (out && !doubt) { skipped.push({ name: name(same[0]).replace(/-?\d{5,}$/, ""), ...out, url: same[0] }); continue; }
    const scent = scentOf(same[0]), s = scents.get(scent) ?? { scent, sure: false, listed: false, urls: [] };
    s.sure ||= !doubt && same.some((u) => PERFUME.test(name(u)));
    s.listed ||= !doubt && now.has(id);
    s.urls.push(...same);
    scents.set(scent, s);
  }
  const found = [...scents.values()].map(({ sure, ...s }) => ({ ...s, sure, countries: new Set(s.urls.map((u) => countryOf(u)?.split("-").pop()).filter(Boolean)).size, forms: new Set(skipped.filter((k) => k.why !== "sets and samples" && s.scent.length > 3 && `-${k.name}-`.includes(`-${s.scent}-`)).map((k) => k.word)).size }));
  return { perfumes: found.filter((s) => s.sure || s.listed), unsure: found.filter((s) => !s.sure && !s.listed), skipped };
}

/** The sitemaps worth reading from an index: a few countries, English first, and the ones for products when they're split up. */
export function pickSitemaps(urls, most = 10) {
  const products = urls.filter((u) => /product/i.test(u)), pool = products.length ? products : urls;
  const rank = (u) => ["en-gb", "en-us", "en", "fr", "de", "nl", "it", "es"].findIndex((l) => new RegExp(`[/_-]${l}([/_.-]|$)`, "i").test(u));
  return [...pool].sort((a, b) => (rank(a) + 99) % 99 - (rank(b) + 99) % 99).slice(0, most);
}

/** What was found, unsure ones too, with neither a profile nor a written reason. A reason can cover several: "lipstick-*". */
export const unexplained = (found, profiles, leftOut = {}) => {
  const reasons = Object.keys(leftOut).map((k) => new RegExp(`^${k.split("*").map((part) => part.replace(/[^\w-]/g, "")).join(".*")}$`));
  const done = new Set(profiles.map((p) => p.sold?.url).filter(Boolean).map(productOf));
  return [...(found?.perfumes ?? []), ...(found?.unsure ?? [])].filter((s) => !reasons.some((rx) => rx.test(s.scent)) && !s.urls.some((u) => done.has(productOf(u))));
};
