import { describe, expect, test } from "bun:test";
import { independentLists, mergePerfume } from "./compare.mjs";
import { allowed, createReader, parseRobots, Refused } from "./fetch.mjs";
import { matchRecords } from "./match.mjs";
import { READERS } from "./official.mjs";
import { parseParfumo } from "./parfumo.mjs";
import { candidates, pyramid, SHOPS } from "./shops.mjs";
import { assignSlugs } from "./slugs.mjs";
import { cleanPerfumers, concentrationOf, noteNames, sameNote } from "./standardize.mjs";

const perfume = (over) => ({ house: "Creed", name: "Aventus", concentration: null, year: 2010, gender: "men", perfumers: [], notes: { top: [], heart: [], base: [], unstructured: [] }, ...over });

describe("reading politely", () => {
  test("robots.txt: longest rule wins, and only our group counts", () => {
    const r = parseRobots("User-agent: OtherBot\nDisallow: /\n\nUser-agent: *\nDisallow: /p/\nAllow: /p/open\nDisallow: /*?sort=\nCrawl-delay: 5");
    expect(allowed(r, "/p/one")).toBe(false);
    expect(allowed(r, "/p/open/1")).toBe(true);
    expect(allowed(r, "/list?sort=a")).toBe(false);
    expect(allowed(r, "/list")).toBe(true);
    expect(r.delay).toBe(5);
  });
  test("a group that names us replaces the general one", () => {
    expect(allowed(parseRobots("User-agent: *\nAllow: /\n\nUser-agent: AromaCatalogueBot\nDisallow: /"), "/x")).toBe(false);
  });
  test("closed and unknown sites are refused before any request", async () => {
    const read = createReader("/tmp/aroma-test-cache");
    for (const url of ["https://www.fragrantica.com/perfume/x.html", "https://www.lelabofragrances.com/x", "https://example.com/"])
      expect(read(url)).rejects.toBeInstanceOf(Refused);
  });
});

describe("standard names", () => {
  test("concentrations", () => {
    expect(concentrationOf("Eau de parfum")).toBe("Eau de Parfum");
    expect(concentrationOf("Extrait de parfum")).toBe("Extrait de Parfum");
    expect(concentrationOf("Candle")).toBe(null);
  });
  test("suppliers aren't perfumers", () => {
    expect(cleanPerfumers(["Jordi Fernández", "Givaudan", "IFF (International Flavors & Fragrances)", "DSM-Firmenich"])).toEqual(["Jordi Fernández"]);
  });
  test("a note loses its extraction words only when the plain note exists", () => {
    const name = noteNames(new Map([["Vanilla", 9], ["Vanilla absolute Orpur®", 1], ["Algae absolute", 1], ["Akigalawood®", 2]]));
    expect(name("Vanilla absolute Orpur®")).toBe("Vanilla");
    expect(name("Algae absolute")).toBe("Algae absolute");
    expect(name("Akigalawood®")).toBe("Akigalawood");
    expect(name("vanilla")).toBe("Vanilla");
  });
  test("the same material under two names", () => {
    expect(sameNote("cardamom oil from India", "Indian cardamom")).toBe(true);
    expect(sameNote("Cedar", "Cedarwood")).toBe(true);
    expect(sameNote("Rose Damascena absolute", "Damask rose")).toBe(true);
    expect(sameNote("ambrette seeds absolute", "Ambrette seed")).toBe(true);
    expect(sameNote("Pink peppercorn", "Pink pepper")).toBe(true);
    expect(sameNote("Green tangerine", "Mandarin orange")).toBe(true);
    expect(sameNote("cassis", "Blackcurrant")).toBe(true);
    expect(sameNote("Pink pepper", "Black pepper")).toBe(false);
    expect(sameNote("Pepper", "Pink pepper")).toBe(true);
    expect(sameNote("Orange", "Orange blossom")).toBe(false);
    expect(sameNote("Violet", "Violet leaf")).toBe(false);
    expect(sameNote("White musk", "Black musk")).toBe(false);
    expect(sameNote("Rose", "Violet")).toBe(false);
  });
});

describe("matching", () => {
  const record = (over) => ({ house: "Creed", name: "Aventus", concentration: null, ...over });
  test("two strengths: only the one that agrees", () => {
    const edt = perfume({ house: "Diptyque", name: "Do Son", concentration: "Eau de Toilette" }), edp = perfume({ house: "Diptyque", name: "Do Son", concentration: "Eau de Parfum" });
    const { matched } = matchRecords([edt, edp], [record({ house: "Diptyque", name: "Do Son", concentration: "Eau de Parfum" })]);
    expect(matched.map((m) => m.perfume)).toEqual([edp]);
  });
  test("never matches a different stated strength, or guesses between two", () => {
    const edt = perfume({ concentration: "Eau de Toilette" });
    expect(matchRecords([edt], [record({ concentration: "Eau de Parfum" })]).matched).toEqual([]);
    expect(matchRecords([perfume()], [record({ concentration: "Eau de Parfum" }), record({ concentration: "Eau de Toilette" })]).ambiguous.length).toBe(2);
  });
  test("accents and a leading number don't matter; a flanker does", () => {
    const base = [perfume({ house: "L'Artisan Parfumeur", name: "33 Abyssae" }), perfume({ name: "Aventus Cologne" })];
    expect(matchRecords(base, [record({ house: "L'Artisan Parfumeur", name: "Abyssaé", concentration: "Eau de Parfum" })]).matched.length).toBe(1);
    expect(matchRecords(base, [record()]).unknown.length).toBe(1);
  });
});

describe("comparing", () => {
  const notes = (o) => ({ top: [], heart: [], base: [], unstructured: [], ...o });
  test("the brand decides its own facts, and disagreement is kept", () => {
    const m = mergePerfume(perfume({ perfumers: ["Erwin Creed"] }), { official: { concentration: "Eau de Parfum", perfumers: ["Jean-Christophe Hérault"], url: "u" }, fragrantica: { year: 2011 } });
    expect(m.concentration).toBe("Eau de Parfum");
    expect(m.perfumers).toEqual(["Jean-Christophe Hérault"]);
    expect(m.evidence.perfumers.differ).toEqual({ parfumo: ["Erwin Creed"] });
    expect(m.year).toBe(2010);
    expect(m.evidence.year.differ).toEqual({ fragrantica: 2011 });
  });
  test("a brand's key notes fill a gap but never replace a full list", () => {
    const official = { key_notes: ["Bergamot", "Birch"], url: "u" };
    expect(mergePerfume(perfume(), { official }).notes.unstructured).toEqual(["Bergamot", "Birch"]);
    const m = mergePerfume(perfume({ notes: notes({ top: ["Calabrian bergamot"], base: ["Musk"] }) }), { official });
    expect(m.notes).toEqual(notes({ top: ["Calabrian bergamot"], base: ["Musk"] }));
    expect(m.evidence.notes.brand_confirms).toEqual(["Bergamot"]);
    expect(m.evidence.notes.brand_adds).toEqual(["Birch"]);
  });
  test("notes only read from a description are never added", () => {
    expect(mergePerfume(perfume(), { official: { mentioned_notes: ["Birch"], url: "u" } }).notes.unstructured).toEqual([]);
  });
});

test("a perfume keeps its address when its concentration becomes known", () => {
  const p = perfume();
  assignSlugs([p]);
  const later = { ...p, slug: p._slug, concentration: "Eau de Parfum" }, fresh = perfume({ ratings: { scent: { votes: 99999 } } });
  assignSlugs([fresh, later]);
  expect(later._slug).toBe("creed-aventus");
  expect(fresh._slug).toBe("creed-aventus-2010");
});

test("Parfumo: notes are read when no perfumer is credited", () => {
  const note = (tier, size, name) => `<span class="clickable_note_img notefont${size}" data-nt="${tier}"><span><img alt=""> ${name}</span></span>`;
  const p = parseParfumo("u", `<div class="notes_list">${note("t", 5, "Bergamot")}${note("b", 0, "Musk")}</div><h2>Reviews</h2>
    <div class="s-circle_l x"></div><div class="text-xs grey">Fresh</div>`);
  expect(p.notes).toEqual({ top: ["Bergamot"], heart: [], base: ["Musk"], unstructured: [] });
  expect(p.note_prominence).toEqual({ Bergamot: 5 });
  expect(p.accord_strengths).toEqual([{ name: "Fresh", strength: 3 }]);
});

describe("brand readers", () => {
  test("Diptyque", () => {
    expect(READERS.diptyque.parse(`<h1 class='product-description__title '> <span class='a'> Orphéon </span> <span class='b'> Eau de parfum </span> </h1> <p class='product-description__ingredients x'> Juniper berry, Cedar </p>`))
      .toEqual({ name: "Orphéon", concentration: "Eau de Parfum", key_notes: ["Juniper berry", "Cedar"] });
  });
  test("L'Artisan Parfumeur: the perfumer comes from the byline only", () => {
    const page = (summary) => JSON.stringify({ name: "Mirabilis", typeOfPerfume: { name: "Eau de Parfum" }, summary, sizing: "75ml", genders: [{ name: "Unisex" }], url: "/p/x", keyIngredients: { keyIngredientItems: [{ name: "Incense" }] } });
    expect(READERS.artisan.parse(page("By Daphné Bugey"))).toMatchObject({ perfumers: ["Daphné Bugey"], gender: "unisex", key_notes: ["Incense"], sizes_ml: [75] });
    expect(READERS.artisan.parse(page("By the sea at dawn")).perfumers).toEqual([]);
  });
  test("Maison Crivelli skips what isn't a fragrance", () => {
    expect(READERS.crivelli.parse(`<h1>Candle</h1><p>Scented candle</p>`)).toBe(null);
  });
});

describe("shops", () => {
  const full = (o) => ({ top: [], heart: [], base: [], unstructured: [], ...o });
  const shop = (name, notes, more) => ({ shop: name, notes: full(notes), ...more });
  test("a pyramid in text, once, without the prose around it", () => {
    expect(pyramid("<p>Creamy.<br>Top Notes: Marine bergamot, Yuzu.<br> Heart Notes: Neroli and Rose. <br>Base Notes: Musk. Made in England. Top notes: Marine bergamot</p>"))
      .toEqual(full({ top: ["Marine bergamot", "Yuzu"], heart: ["Neroli", "Rose"], base: ["Musk"] }));
    expect(pyramid("Top notes: a bright and sparkling opening that recalls the sea at dawn")).toEqual(full());
  });
  test("brackets, places and prose in a shop's list", () => {
    expect(pyramid("Top notes: Pepper (pink/rose)... Heart notes: Bulgarian and Turkish Roses, Florals (Mock Orange, Sweet Pea), Rose (Centifolia). Base notes: A rush of galbanum, Musk"))
      .toEqual(full({ top: ["pink Pepper"], heart: ["Turkish Roses", "Florals", "Rose"] }));
  });
  test("the same list in two shops counts once", () => {
    const a = shop("A", { top: ["Saffron", "Coriander"] }), b = shop("B", { top: ["coriander"], base: ["saffron"] });
    expect(independentLists([a, b]).map((l) => l.shops)).toEqual([["A", "B"]]);
    const mine = perfume({ notes: full({ unstructured: ["Oud"] }) });
    expect(mergePerfume(mine, { shops: [a, b] }).notes.unstructured).toEqual(["Oud"]);
  });
  test("two different lists that share a note add it", () => {
    const shops = [shop("A", { top: ["Coriander"], base: ["Oud"] }), shop("B", { heart: ["Coriander", "Nutmeg"] })];
    const m = mergePerfume(perfume({ notes: full({ unstructured: ["Oud"] }) }), { shops });
    expect(m.notes.unstructured).toEqual(["Oud", "Coriander"]);
    expect(m.evidence.notes.only_shops).toEqual(["Nutmeg"]);
  });
  test("a shop's list fills a gap, with what the brand names", () => {
    const m = mergePerfume(perfume(), { shops: [shop("A", { top: ["Lemon"], base: ["Musk"] })], official: { key_notes: ["Musk", "Birch"], url: "u" } });
    expect(m.notes).toEqual(full({ top: ["Lemon"], base: ["Musk"], unstructured: ["Birch"] }));
    expect(m.evidence.notes.unconfirmed).toEqual(["Lemon", "Birch"]);
  });
  test("shops that disagree on the strength leave it empty; the brand settles it", () => {
    const shops = [shop("A", {}, { concentration: "Extrait de Parfum" }), shop("B", {}, { concentration: "Eau de Parfum" })];
    expect(mergePerfume(perfume(), { shops }).concentration).toBe(null);
    expect(mergePerfume(perfume(), { shops, official: { concentration: "Eau de Parfum", url: "u" } }).concentration).toBe("Eau de Parfum");
  });
  test("only pages that could be ours are read", () => {
    const url = (slug, title) => `<url><loc>https://x/products/${slug}</loc><image:title>${title}</image:title></url>`;
    expect(candidates(url("aventus", "Aventus") + url("creed-viking", "V") + url("other", "Other") + url("creed-sample", "S"), [perfume()])).toEqual(["https://x/products/aventus", "https://x/products/creed-viking"]);
  });
  test("Les Senteurs", () => {
    expect(SHOPS["Les Senteurs"].parse(`{"vendor":"Creed"}<script>"sku":"C1","title":"50ml Extrait"</script><div class="product__title" ><h1>Aventus</h1></div><p class="product__gender x">Men</p><div class="product__notes x"><p>Top Notes: Apple. Base Notes: Birch.</p></div>`))
      .toEqual({ house: "Creed", name: "Aventus", concentration: "Extrait de Parfum", gender: "men", notes: full({ top: ["Apple"], base: ["Birch"] }) });
  });
});
