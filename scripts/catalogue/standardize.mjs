// One spelling for concentrations, notes, people and names, whatever source they come from.
export const plain = (s) => (s ?? "").replace(/[øØ]/g, "o").replace(/[œŒ]/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

const CONCENTRATIONS = [
  [/^(extrait|extrait de parfum|pure perfume|perfume extract)$/, "Extrait de Parfum"],
  [/^(eau de parfum|edp)( spray)?$/, "Eau de Parfum"],
  [/^(eau de toilette|edt)( spray)?$/, "Eau de Toilette"],
  [/^(eau de cologne|edc)( spray)?$/, "Eau de Cologne"],
  [/^parfum$/, "Parfum"],
  [/^cologne$/, "Cologne"],
];
/** The standard concentration a text states, or null when it isn't one of them. */
export const concentrationOf = (s) => CONCENTRATIONS.find(([rx]) => rx.test(plain(s)))?.[1] ?? null;

// Fragrance suppliers that sources list among the perfumers.
const COMPANIES = /^(givaudan|iff\b.*|international flavors.*|dsm firmenich|firmenich|symrise|robertet|takasago|mane|cpl aromas|drom|argeville|expressions parfumees|quest international|luzi)$/;
export const isCompany = (name) => COMPANIES.test(plain(name));
export const cleanPerfumers = (names) => [...new Map((names ?? []).map((n) => n.replace(/\s+/g, " ").trim()).filter((n) => n && !isCompany(n)).map((n) => [plain(n), n])).values()];

// Supplier trademarks and extraction words say how an ingredient was made, not what it smells of.
const EXTRACTION = /\b(orpur|co2|absolute|resinoid|essential oil|essence|extract|oil)\b/gi;
const bare = (name) => name.replace(/[®™]/g, "").replace(EXTRACTION, " ").replace(/\s+/g, " ").trim();

/**
 * Returns a function that gives each note its standard name. Extraction words go only when the
 * plainer note already exists in the catalogue, so nothing is renamed to a note we don't have:
 * "Vanilla absolute Orpur®" becomes "Vanilla", but "Algae absolute" stays unless there is an "Algae".
 */
export function noteNames(counts) {
  const byKey = new Map();
  const add = (name, n) => {
    const key = plain(name), seen = byKey.get(key);
    if (!seen || n > seen.n) byKey.set(key, { name, n: Math.max(n, seen?.n ?? 0) });
  };
  for (const [name, n] of counts) add(name.replace(/[®™]/g, "").replace(/\borpur\b/gi, "").replace(/\s+/g, " ").trim(), n);
  return (raw) => {
    const tidy = raw.replace(/[®™]/g, "").replace(/\borpur\b/gi, "").replace(/\s+/g, " ").trim();
    const simple = byKey.get(plain(bare(raw)));
    return (simple ?? byKey.get(plain(tidy)))?.name ?? tidy;
  };
}

// Words that describe where a material is from or how it was treated, ignored when asking whether
// two sources mean the same note ("cardamom oil from India" and "Indian cardamom").
const FILLER = new Set(("of the de from and a an oil bark wood woods absolute extract essence accord note notes butter bean beans berry berries root seed bud " +
  "toasted roasted candied smoky fresh sea essential lmr naturals co2 true core india indian indonesia indonesian madagascar venezuela venezuelan calabria calabrian " +
  "italy italian france french haiti haitian java bourbon australia australian egypt egyptian bulgaria bulgarian turkey turkish morocco moroccan sri lanka ceylon " +
  "laos laotian siam somalia somali virginia atlas sicily sicilian florence florentine provence provencal grasse damask damascena centifolia sambac grandiflorum orpur spain spanish china chinese brazil brazilian tunisia tunisian japan japanese comorian tahiti tahitian").split(" "));
const SAME = {
  cedarwood: "cedar", incense: "frankincense", olibanum: "frankincense", orris: "iris", agarwood: "oud", oudh: "oud", currant: "blackcurrant", cassis: "blackcurrant",
  cocoa: "cacao", rosa: "rose", peppercorn: "pepper", rockrose: "cistus", vetyver: "vetiver", guaiac: "gaiac", litchi: "lychee", tangerine: "mandarin", akigalawood: "akigala",
};
// "berries" to "berry", "leaves" to "leaf", "musks" to "musk"; "citrus" and "cistus" stay.
const single = (w) => w.replace(/ies$/, "y").replace(/eaves$/, "eaf").replace(/([^siu])s$/, "$1");
export function noteCore(name) {
  const words = plain(name).split(" ");
  const same = (list) => list.map(single).map((w) => SAME[w] ?? w);
  const core = same(words.filter((w) => !FILLER.has(w))).filter((w) => !FILLER.has(w));
  if (core.includes("mandarin")) return new Set(core.filter((w) => w !== "orange"));   // "Mandarin orange"
  return new Set(core.length ? core : same(words));
}
// One source may be more exact than another ("Musk", "White musk"), as long as the two don't conflict.
const SHADES = new Set(["white", "pink", "black", "red", "green", "bitter", "sweet"]);
/** Whether two note names mean the same material: the same telling words, give or take a shade. */
export function sameNote(a, b) {
  const x = noteCore(a), y = noteCore(b);
  const onlyX = [...x].filter((w) => !y.has(w)), onlyY = [...y].filter((w) => !x.has(w));
  if (onlyX.length && onlyY.length) return false;
  return onlyX.length < x.size && onlyY.length < y.size && [...onlyX, ...onlyY].every((w) => SHADES.has(w));
}
