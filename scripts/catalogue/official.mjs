// Readers for the brands' own sites. Each lists a brand's fragrance pages and reads the facts from one:
//   { house, name, concentration, key_notes, perfumers, gender, sizes_ml, url }
// Facts only: no descriptions are kept. Brands publish a few "key notes", never the whole pyramid,
// so key_notes is a partial list. Fields a brand doesn't state are left out.
import { decode, first, locs, text } from "./html.mjs";
import { Refused } from "./fetch.mjs";
import { concentrationOf } from "./standardize.mjs";

const list = (s) => (s ? s.split(/,|;/).map((x) => x.replace(/\.$/, "").trim()).filter(Boolean) : []);
const GENDERS = { woman: "women", women: "women", man: "men", men: "men", unisex: "unisex" };
const genderOf = (names) => { const g = [...new Set(names.map((n) => GENDERS[n.toLowerCase()]).filter(Boolean))]; return g.length > 1 ? "unisex" : g[0] ?? null; };
const sizes = (s) => [...new Set([...s.matchAll(/\b(\d+(?:[.,]\d+)?)\s?ml\b/gi)].map((m) => Number(m[1].replace(",", "."))))];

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
  const { pages, parse } = READERS[reader];
  const urls = [...new Set(await pages(read))];
  const found = new Map();
  let empty = 0, failed = 0, inARow = 0;
  for (const url of urls) {
    let facts = null;
    try {
      const page = await read(url);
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
    const key = `${facts.name}|${facts.concentration}`.toLowerCase();
    const seen = found.get(key);
    if (seen) seen.sizes_ml = [...new Set([...(seen.sizes_ml ?? []), ...(facts.sizes_ml ?? [])])].sort((a, b) => a - b);
    else found.set(key, { house, url, ...facts });
  }
  log(`${house}: ${urls.length} pages, ${found.size} fragrances, ${empty} pages without fragrance facts, ${failed} failed`);
  return [...found.values()];
}
