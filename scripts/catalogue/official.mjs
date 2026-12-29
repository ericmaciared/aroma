// Readers for the brands' own sites. Each lists a brand's fragrance pages and reads the facts from one:
//   { house, name, concentration, key_notes, perfumers, gender, sizes_ml, url }
// and, for a house we have nothing on yet, key_tiers, family and image_url (see add.mjs).
// Facts only: no descriptions are kept. Brands publish a few "key notes", never the whole pyramid,
// so key_notes is a partial list. Fields a brand doesn't state are left out.
import { decode, first, locs, text } from "./html.mjs";
import { Refused } from "./fetch.mjs";
import { concentrationOf, sameNote } from "./standardize.mjs";

const list = (s) => (s ? s.split(/,|;/).map((x) => x.replace(/\.$/, "").trim()).filter(Boolean) : []);
const GENDERS = { woman: "women", women: "women", man: "men", men: "men", female: "women", male: "men", unisex: "unisex" };
const genderOf = (names) => { const g = [...new Set(names.map((n) => GENDERS[n.toLowerCase()]).filter(Boolean))]; return g.length > 1 ? "unisex" : g[0] ?? null; };
const sizes = (s) => [...new Set([...s.matchAll(/\b(\d+(?:[.,]\d+)?)\s?ml\b/gi)].map((m) => Number(m[1].replace(",", "."))))];

const productCode = (url) => url.match(/--(\d{18})$/)?.[1];
const NOT_PERFUME = /sample|unboxed|gift|soap|lotion|wash|cream|candle|diffuser|-mist$|lip-balm|hair|pouch|-oil|-gel|deodorant|collection|library|\bset\b|trio|duo-/;
const SMALL = /^(a|and|at|by|de|du|of|the|to|about)$/;
/** "THE TRAGEDY OF LORD GEORGE" as "The Tragedy of Lord George". */
export const titleCase = (s) => s.toLowerCase().split(" ").map((w, i) => (i && SMALL.test(w) ? w : w.replace(/(^|[-'’](?=\p{L}{2}))\p{L}/gu, (c) => c.toUpperCase()))).join(" ");
const PENHALIGONS_TIERS = { HEAD: "top", HEART: "heart", BASE: "base" };
const gaultierNote = (s) => s.trim().replace(/ (accord|notes?)$/i, "").replace(/^santal wood$/i, "Sandalwood").replace(/^vanilla pod$/i, "Vanilla").replace(/^rasperry$/i, "Raspberry").replace(/^salty$/i, "Salt").replace(/^./, (c) => c.toUpperCase());
const GAULTIER_TIERS = { TOP: "top", HEART: "heart", MIDDLE: "heart", BASE: "base" };
// Names the site abbreviates or misspells.
const PENHALIGONS_PERFUMERS = {
  "UNKNOWN": [], "M.PICKTHALL": ["Michael Pickthall"], "M.PICKTHALL/MIKE PARROTT (REVISED)": ["Michael Pickthall", "Mike Parrott"], "MARIE SALAGMAGNE": ["Marie Salamagne"],
};

const penhaligonsNote = (s) => s.trim().replace(/ (accord|absolute|firabs)$/i, "").replace(/^cardamon$/i, "Cardamom").replace(/^daphne flower$/i, "Daphne");

export const READERS = {
  diptyque: {
    async pages(read) {
      const index = await read("https://diptyqueparis.com/sitemap.xml");
      const map = locs(index).find((u) => /\/en-\w\w\/sitemap_products/.test(u));
      const urls = locs(await read(map)).filter((u) => /\/products\/(eau-de-parfum|eau-de-toilette|extrait)/.test(u) && !/refill|set|coffret|travel/.test(u));
      return urls;
    },
    parse(html) {
      const h1 = html.match(/<h1 class='product-description__title[^>]*>([\s\S]*?)<\/h1>/)?.[1];
      if (!h1) return null;
      const [name, kind] = [...h1.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((m) => text(m[1]));
      return { name, concentration: concentrationOf(kind), key_notes: list(first(/<p class='product-description__ingredients[^>]*>([\s\S]*?)<\/p>/, html)) };
    },
  },

  crivelli: {
    async pages(read) {
      const index = await read("https://maisoncrivelli.com/sitemap.xml");
      return locs(await read(locs(index).find((u) => u.includes("/en-gb/sitemap_products")))).filter((u) => u.includes("/products/"));
    },
    parse(html) {
      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/);
      const concentration = h1 && concentrationOf(text(h1[2]));
      if (!concentration) return null;
      // The heading splits the name for styling, so take it from the breadcrumb.
      const crumb = [...html.matchAll(/"position":\s*\d+,\s*"name":\s*"([^"]+)"/g)].at(-1)?.[1];
      const materials = first(/Key raw materials\s*<\/strong>\s*:?([\s\S]*?)(?:<br|<\/p>)/i, html);
      return { name: crumb ? JSON.parse(`"${crumb}"`) : null, concentration, key_notes: list(materials) };
    },
  },

  artisan: {
    async pages(read) {
      const map = await read("https://api.artisanparfumeur.com/puigcommercewebservices/v2/basesites/lapUkSite/sitemap/product.xml");
      return locs(map).filter((u) => /eau-de-(parfum|toilette|cologne)|extrait/.test(u) && !/\bset\b|coffret|discovery/.test(u)).map((u) =>
        `https://api.artisanparfumeur.com/puigcommercewebservices/v2/lapUkSite/products/${u.match(/(\d{12,})$/)?.[1]}?fields=FULL&lang=en_GB&curr=GBP`);
    },
    parse(json) {
      const p = JSON.parse(json);
      const concentration = concentrationOf(p.typeOfPerfume?.name);
      if (!p.name || !concentration) return null;
      const by = p.summary?.match(/^By (\p{Lu}[\p{L}'’-]+(?: \p{L}[\p{L}'’-]+){1,3})\.?$/u)?.[1];
      return {
        name: decode(p.name), concentration, gender: genderOf((p.genders ?? []).map((g) => g.name)), perfumers: by ? [by] : [],
        key_notes: (p.keyIngredients?.keyIngredientItems ?? []).map((k) => k.name).filter(Boolean),
        sizes_ml: sizes(p.sizing ?? ""), url: "https://www.artisanparfumeur.com/uk/en_GB" + p.url,
      };
    },
  },

  // The UK and US sites each leave things out (the UK one its perfumers), so both are read and combined.
  // The pages are drawn by scripts: `browser` names the answer from the site that holds the product.
  penhaligons: {
    browser: (url) => new RegExp(`/products/${productCode(url)}\\?`),
    async pages(read) {
      const best = new Map();   // the biggest bottle of each perfume, per region; the later listing of two
      for (const [region, site] of [["uk", "penhaligonsUkSpSite"], ["us", "penhaligonsUsSpSite"]])
        for (const url of locs(await read(`https://api.penhaligons.com/puigcommercewebservices/v2/basesites/${site}/sitemap/product.xml`))) {
          const m = url.match(/\/(?:uk|us)\/en\/p\/(.+)-(\d+)ml--\d{18}$/);
          if (!m || m[2] < 30 || NOT_PERFUME.test(m[1])) continue;
          const key = `${region}|${m[1].replace(/-eau-de-(parfum|toilette|cologne)$/, "")}`, seen = best.get(key);
          if (!seen || Number(m[2]) >= seen.ml) best.set(key, { ml: Number(m[2]), url });
        }
      return [...best.values()].map((b) => b.url);
    },
    parse(json) {
      const p = JSON.parse(json);
      const name = titleCase(decode(p.name ?? "").trim().replace(/^penhaligon[’']s /i, ""));
      if (!name || !p.typeOfPerfume?.name) return null;
      const notes = (p.keyIngredients?.keyIngredientItems ?? []).map((k) => ({ name: penhaligonsNote(k.title ?? ""), tier: PENHALIGONS_TIERS[k.shortDescription?.split(" ")[0].toUpperCase()] ?? null })).filter((n) => n.name);
      const picture = (p.images ?? []).find((i) => i.imageType === "PRIMARY") ?? p.images?.[0];
      return {
        name, concentration: concentrationOf(p.typeOfPerfume?.name), gender: genderOf((p.genders ?? []).map((g) => g.name)),
        perfumers: PENHALIGONS_PERFUMERS[p.creator?.name?.trim()] ?? (p.creator?.name?.trim() ? [titleCase(p.creator.name.trim())] : []),
        key_notes: notes.map((n) => n.name), key_tiers: notes.map((n) => n.tier), family: p.onlineFamily?.name ?? null,
        sizes_ml: sizes(p.sizing ?? ""), in_stock: /inStock|lowStock/.test(p.stock?.stockLevelStatus ?? ""),
        image_url: picture ? decode(picture.url).replace(/\?.*/, "?$Transparent-png$") : null,
      };
    },
    // `a` was read first. Notes keep their tier only while both sites agree on it.
    combine(a, b) {
      const tiers = new Map();
      for (const r of [a, b]) r.key_notes.forEach((n, i) => {
        const known = [...tiers.keys()].find((k) => sameNote(k, n));
        if (!known) tiers.set(n, r.key_tiers[i]);
        else if (r.key_tiers[i] !== tiers.get(known)) tiers.set(known, null);
      });
      return {
        ...b, ...a, concentration: a.concentration ?? b.concentration, perfumers: a.perfumers.length ? a.perfumers : b.perfumers, family: a.family ?? b.family,
        key_notes: [...tiers.keys()], key_tiers: [...tiers.values()], in_stock: a.in_stock || b.in_stock, sizes_ml: [...new Set([...a.sizes_ml, ...b.sizes_ml])],
      };
    },
  },

  // One page per perfume: its bottle sizes repeat the same facts. The pages are drawn by scripts, as at Penhaligon's.
  gaultier: {
    browser: (url) => new RegExp(`/products/${url.match(/-(\d{18})$/)?.[1]}\\?`),
    async pages(read) {
      const best = new Map();
      for (const map of ["uk/product-en-gbp", "us/product-en_us-usd"])
        for (const url of locs(await read(`https://www.jeanpaulgaultier.com/sitemap/${map}.xml`))) {
          const slug = url.match(/\/p\/[^/]+\/(.+)-\d{18}$/)?.[1];
          if (slug && /eau-de-|parfum|elixir/.test(slug) && !/gift-set|\brefill|recharge|travel-spray|beauty-to-go|collector|pride|shave/.test(slug) && !best.has(slug)) best.set(slug, url);
        }
      return [...best.values()];
    },
    parse(json) {
      const p = JSON.parse(json);
      const kind = p.typeOfPerfume?.name;
      if (!p.name || !kind) return null;
      const notes = (p.notes ?? []).flatMap((n) => list(decode(n.description ?? "").replace(/\s+(and|&)\s+/gi, ", ")).map((name) => ({ name: gaultierNote(name), tier: GAULTIER_TIERS[n.title?.split(" ")[0].toUpperCase()] ?? null })));
      return {
        name: decode(p.name).trim().replace(/^travel spray /i, ""), concentration: concentrationOf(kind), gender: genderOf((p.genders ?? []).map((g) => g.name)),
        key_notes: notes.map((n) => n.name), key_tiers: notes.map((n) => n.tier), sizes_ml: sizes(p.sizing ?? ""),
      };
    },
  },

  // Creed names its notes only in prose, so this reader gives the notes the prose mentions that are
  // already in our vocabulary. They can confirm a note but aren't a list the brand published.
  creed: {
    async pages(read) {
      const index = await read("https://www.creedfragrance.com/sitemapindex-product.xml.gz");
      const maps = await Promise.all(locs(index).map(read));
      return maps.flatMap((m) => [...m.matchAll(/<url><loc>([^<]+)/g)].map((x) => x[1]))
        .filter((u) => u.includes("/p/") && !/oil|gel|soap|balm|deodorant|lotion|candle|set|sample|atomi|refill|shower|cream|wash|hair|leather|funnel|vial|engrav|gift/.test(u));
    },
    parse(html, { vocabulary }) {
      const name = first(/<h1[^>]*data-testid="pdp-product-title"[^>]*>([\s\S]*?)<\/h1>/, html);
      const about = first(/<div class="[^"]*product-subtitle[^"]*"[^>]*>([\s\S]*?)<\/div>/, html);
      if (!name || !about) return null;
      const prose = ` ${about.toLowerCase().replace(/[^\p{L}]+/gu, " ")} `;
      const found = vocabulary.filter((n) => prose.includes(` ${n.toLowerCase()} `));
      return { name, concentration: null, mentioned_notes: found.filter((n) => !found.some((o) => o !== n && o.toLowerCase().includes(n.toLowerCase()))) };
    },
  },
};

export async function readBrand(house, reader, read, context, log = () => {}) {
  const { pages, parse, browser, combine } = READERS[reader];
  const urls = [...new Set(await pages(read))];
  const found = new Map();
  let empty = 0, failed = 0, inARow = 0;
  for (const url of urls) {
    let facts = null;
    try {
      const page = await (browser ? context.browse(url, browser(url)) : read(url));
      facts = page && parse(page, context);
      inARow = 0;
    } catch (e) {
      // Sitemaps list products that are gone, so one bad page is skipped. Many in a row is a real problem.
      if (e instanceof Refused || ++inARow >= 8) throw e;
      failed++;
      continue;
    }
    if (!facts?.name) { empty++; continue; }
    // Sizes are separate pages on some sites: one record per name and concentration.
    const key = combine ? facts.name.toLowerCase() : `${facts.name}|${facts.concentration}`.toLowerCase();
    const seen = found.get(key);
    if (seen && combine) found.set(key, combine(seen, { house, url, ...facts }));
    else if (seen) seen.sizes_ml = [...new Set([...(seen.sizes_ml ?? []), ...(facts.sizes_ml ?? [])])].sort((a, b) => a - b);
    else found.set(key, { house, url, ...facts });
  }
  log(`${house}: ${urls.length} pages, ${found.size} fragrances, ${empty} pages without fragrance facts, ${failed} failed`);
  return [...found.values()];
}
