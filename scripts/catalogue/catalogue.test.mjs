import { describe, expect, test } from "bun:test";
import { independentLists, mergePerfume } from "./compare.mjs";
import { allowed, createReader, parseRobots, Refused } from "./fetch.mjs";
import { matchRecords } from "./match.mjs";
import { newPerfumes } from "./add.mjs";
import { missing, ready } from "./complete.mjs";
import market from "./market.json";
import { marketStatus } from "./market.mjs";
import { brandPyramid, consolidate, estimate, likelyTier, materialOf, settle, usualTier } from "./notes.mjs";
import { READERS } from "./official.mjs";
import sharp from "sharp";
import imageLoader from "../../src/lib/image-loader.ts";
import { houseFolders, sizedKey, syncSizes, WIDTHS } from "./bottle-sizes.mjs";
import { compare, markOf, toReview, whatChanged } from "./update.mjs";
import houseFacts from "../../src/lib/catalog/house-facts.json";
import { occasion } from "../../src/lib/catalog/wear.mjs";
import { estimates, roundedPrice } from "../../src/lib/catalog/estimates.ts";
import { genderLean, houseLevel, popularity, seasons, strengths } from "./estimate.mjs";
import { addTo, fromSite, onSiteAs } from "./existing.mjs";
import { pickSitemaps, scentOf, sortProducts, unexplained } from "./find.mjs";
import { checkProfile, pageSays, toRecord } from "./profile.mjs";
import { parseParfumo } from "./parfumo.mjs";
import { addPictures } from "./pictures.mjs";
import picks from "./pictures.json";
import { candidates, pyramid, SHOPS } from "./shops.mjs";
import { applyReference, notesIn, parsePerfume, reinforce, vocabularyOf } from "./reference.mjs";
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

describe("Penhaligon's", () => {
  const { parse, combine, pages, browser } = READERS.penhaligons;
  const page = (more) => JSON.stringify({ name: "THE TRAGEDY OF LORD GEORGE", productType: "FRAGRANCE", typeOfPerfume: { name: "Eau de Parfum" }, genders: [{ name: "Male" }], sizing: "75ml",
    keyIngredients: { keyIngredientItems: [{ title: "Ambrox", shortDescription: "HEAD NOTE" }, { title: "Rum Accord", shortDescription: "HEART NOTE" }] }, stock: { stockLevelStatus: "outOfStock" },
    images: [{ imageType: "PRIMARY", url: "https://x/is/image/puig/Lord?$Transparent-png$&amp;version=1" }], ...more });
  test("one page", () => {
    expect(parse(page())).toEqual({ name: "The Tragedy of Lord George", concentration: "Eau de Parfum", gender: "men", perfumers: [], key_notes: ["Ambrox", "Rum"], key_tiers: ["top", "heart"], family: null,
      sizes_ml: [75], in_stock: false, image_url: "https://x/is/image/puig/Lord?$Transparent-png$" });
    expect(parse(page({ name: "PENHALIGON'S ALULA" })).name).toBe("Alula");
    expect(parse(page({ typeOfPerfume: null }))).toBe(null);
  });
  test("two regions: gaps are filled, and a tier they disagree on is dropped", () => {
    const us = page({ creator: { name: "ALBERTO MORILLAS" }, stock: { stockLevelStatus: "inStock" }, keyIngredients: { keyIngredientItems: [{ title: "Rum", shortDescription: "BASE NOTE" }, { title: "Ambrox", shortDescription: "HEAD NOTE" }] } });
    expect(combine(parse(page()), parse(us))).toMatchObject({ perfumers: ["Alberto Morillas"], in_stock: true, key_notes: ["Ambrox", "Rum"], key_tiers: ["top", null] });
  });
  test("the biggest bottle of each perfume, and nothing else", async () => {
    const url = (s) => `https://www.penhaligons.com/uk/en/p/${s}--000000000065173406`;
    const map = ["luna-eau-de-toilette-30ml", "luna-eau-de-toilette-100ml", "luna-soap-150g", "luna-body-mist-150ml", "the-blazing-mister-sam-eau-de-parfum-75ml", "a-balm-of-calm-eau-de-parfum-100ml", "cairo-sample-15ml"].map((s) => `<loc>${url(s)}</loc>`).join("");
    expect(await pages(async (u) => (u.includes("Uk") ? map : ""))).toEqual(["luna-eau-de-toilette-100ml", "the-blazing-mister-sam-eau-de-parfum-75ml", "a-balm-of-calm-eau-de-parfum-100ml"].map(url));
    expect(browser(url("x")).test("https://api.x/products/000000000065173406?fields=FULL")).toBe(true);
  });
});

test("a house we don't have is added, one we have isn't", () => {
  const record = { house: "New House", name: "One", concentration: "Eau de Parfum", key_notes: ["rose", "Oud"], key_tiers: ["top", null], family: "Leather", url: "u" };
  const [p, ...rest] = newPerfumes([perfume()], [record, { ...record, house: "Creed" }], (n) => n);
  expect(rest).toEqual([]);
  expect(p).toMatchObject({ house: "New House", notes: { top: [], unstructured: ["Rose", "Oud"] }, evidence: { notes: { key_only: true } } });
  expect(p.accords.slice(0, 2)).toEqual(["Leathery", "Rose"]);
});

describe("Osmetheca", () => {
  const html = `<h1>Black Orchid</h1><div class="hero-meta"><div><span>Year</span> &middot; 2006</div><div><span>House</span> &middot; Tom Ford</div><div><span>Family</span> &middot; Amber</div></div>
    <div class="signature-cell-label">Perfumer</div><div class="signature-cell-content"><a href="/en/perfumers/a.html">Pierre Negrin</a>, under the creative direction of <a href="/en/perfumers/b.html">Tom Ford</a></div>
    <div class="signature-cell-label">Audience</div><div class="signature-cell-content">Historically marketed to women.</div>
    <div class="signature-cell-label">Concentration</div><div class="signature-cell-content">Eau de parfum, also offered as an extrait</div>
    <div class="pyramid-row-label">Top</div><span class="pyramid-row-note-name">Bergamot, lemon</span><div class="pyramid-row-label">Palette</div><span class="pyramid-row-note-name">Fruity facets &middot; Black truffle</span></section>`;
  test("one page", () => {
    expect(parsePerfume(html, "u")).toEqual({ house: "Tom Ford", name: "Black Orchid", year: 2006, concentration: "Eau de Parfum", perfumers: ["Pierre Negrin"], gender: "women", family: "Amber",
      notes: { top: ["Bergamot", "Lemon"], heart: [], base: [], unstructured: ["Black truffle"] }, url: "u" });
  });
  test("other names for the tiers", () => {
    const page = html.replace(">Top<", ">Head<").replace(">Palette<", ">Soul<");
    expect(parsePerfume(page, "u").notes).toEqual({ top: ["Bergamot", "Lemon"], heart: [], base: ["Black truffle"], unstructured: [] });
  });
  test("impressions aren't notes", () => expect(notesIn("Luminous citrus &middot; Balsamic warmth · Bitter orange (bigarade) and gin-and-tonic")).toEqual(["Citrus", "Bitter orange", "Gin-and-tonic"]));
  test("notes take the names we use", () => {
    const name = vocabularyOf(new Map([["Juniper berry", 9], ["Musk", 50], ["Green notes", 3]]), (n) => n);
    expect(["Juniper berries", "Musks", "Green notes", "Woody", "Sansho"].map(name)).toEqual(["Juniper berry", "Musk", "Green notes", null, "Sansho"]);
  });
  const record = { ...parsePerfume(html, "u"), house: "Creed", name: "Aventus", concentration: "Eau de Parfum" };
  test("what we have stays, gaps are filled, and the page is credited", () => {
    const p = reinforce(perfume({ source: "parfumo", year: 2010, notes: { top: [], heart: [], base: [], unstructured: ["Bergamot", "Birch"] } }), record);
    expect(p).toMatchObject({ year: 2010, perfumers: ["Pierre Negrin"], credit_url: "u", notes: { top: ["Bergamot", "Lemon"], unstructured: [] }, evidence: { notes: { osmetheca: { left_out: ["Birch"] } } } });
    expect(p.evidence.year.differ.osmetheca).toBe(2006);
  });
  test("the brand wins, then the page, then Parfumo", () => {
    const base = perfume({ source: "parfumo", gender: "men", perfumers: ["Someone Else"], notes: { top: [], heart: [], base: ["Bergamot"], unstructured: [] } });
    const p = reinforce(base, record);
    expect(p).toMatchObject({ gender: "women", perfumers: ["Pierre Negrin"], notes: { top: ["Bergamot", "Lemon"], base: [] } });
    expect(p.evidence.gender).toMatchObject({ from: "osmetheca", differ: { parfumo: "men" } });
    expect(reinforce({ ...base, evidence: { perfumers: { from: "official", agree: [] } } }, record).perfumers).toEqual(["Someone Else"]);
    expect(reinforce({ ...base, perfumers: ["Pierre Negrin", "David Apel"] }, record).perfumers).toEqual(["Pierre Negrin", "David Apel"]);
  });
  test("perfumes we lack are added", () => {
    const { perfumes, added } = applyReference([perfume({ concentration: "Eau de Parfum" })], [record, { ...record, name: "Other" }], (n) => n);
    expect([perfumes.length, added.map((p) => [p.name, p.credit_url, p.accords[0]])]).toEqual([1, [["Other", "u", "Oriental"]]]);
  });
  test("a perfumer keeps the spelling we have", () => {
    const { added } = applyReference([perfume({ perfumers: ["Pierre Négrin"] })], [{ ...record, name: "Other" }], (n) => n);
    expect(added[0].perfumers).toEqual(["Pierre Négrin"]);
  });
});

describe("picked pictures", () => {
  const pick = (slug, flags = []) => ({ slug, page: `https://brand.test/${slug}`, picture: `https://brand.test/${slug}.png`, flags });
  test("each perfume gets its picture and what could be better about it", () => {
    const perfumes = [{ slug: "a" }, { slug: "b", image: { source_url: "https://brand.test/old.png", webp_720x900: "images/webp/old.webp" } }, { slug: "c" }];
    const { added, skipped } = addPictures(perfumes, [pick("a", ["angled"]), pick("b"), pick("c"), pick("d")], (webp) => webp !== "images/webp/c.webp");
    expect(added).toBe(1);
    expect(perfumes[0].image).toEqual({ origin: "brand_site", page_url: "https://brand.test/a", source_url: "https://brand.test/a.png", webp_720x900: "images/webp/a.webp", flags: ["angled"] });
    expect(perfumes[1].image.webp_720x900).toBe("images/webp/old.webp");
    expect(perfumes[2].image).toBeUndefined();
    expect(skipped).toHaveLength(3);
  });
  test("the list names every perfume once, with flags we know", () => {
    expect(new Set(picks.map((p) => p.slug)).size).toBe(picks.length);
    for (const p of picks) for (const flag of p.flags) expect(flag).toMatch(/^(angled|covered|source only \d+x\d+px .+)$/);
  });
});

describe("one list of notes", () => {
  const list = (over) => ({ top: [], heart: [], base: [], unstructured: [], ...over });
  const pyramids = Array.from({ length: 5 }, () => ({ notes: list({ top: ["Bergamot", "Lavender"], heart: ["Rose", "Jasmine"], base: ["Tonka bean", "Rose"] }) }));
  const usual = usualTier(pyramids);
  test("Grand Soir: a list and a pyramid become one pyramid", () => {
    const ours = list({ unstructured: ["Siam benzoin", "Vanilla", "Spanish labdanum", "Brazilian tonka bean", "Ceylonese cinnamon leaf", "Provençal lavender", "Venezuelan tonka bean"] });
    const page = list({ top: ["Cistus labdanum", "Lavandin", "Cinnamon leaf"], heart: ["Siam benzoin"], base: ["Amber", "Vanilla"] });
    const { notes, placed, adds } = consolidate(ours, page, { usual });
    expect(notes).toEqual(list({ top: ["Spanish labdanum", "Provençal lavender", "Ceylonese cinnamon leaf"], heart: ["Siam benzoin"], base: ["Amber", "Vanilla", "Tonka bean"] }));
    expect([placed.length, adds]).toEqual([2, ["Amber"]]);
  });
  test("two pyramids: the fuller one, with only what another source confirms", () => {
    const page = list({ top: ["Bergamot"], heart: ["Rose"], base: ["Musk"] });
    expect(consolidate(list({ top: ["Lemon", "Bergamot"], heart: ["Iris"], base: ["Oud"] }), page, { usual }).notes).toMatchObject({ top: ["Lemon", "Bergamot"], base: ["Oud"] });
    const same = list({ top: ["Lemon"], heart: ["Iris"], base: ["Oud"] });
    expect(consolidate(same, page, { usual, confirmed: (n) => n === "Oud" })).toMatchObject({ notes: list({ top: ["Bergamot"], heart: ["Rose"], base: ["Musk", "Oud"] }), left_out: ["Lemon", "Iris"] });
  });
  test("a list beside a pyramid is placed or left out, and families go", () => {
    const { notes, placed, left_out } = settle(list({ top: ["Lemon"], base: ["Vanilla"], unstructured: ["Woods", "Tonka bean", "Matcha", "Bourbon vanilla"] }), usual);
    expect(notes).toEqual(list({ top: ["Lemon"], base: ["Vanilla", "Tonka bean"] }));
    expect([placed, left_out]).toEqual([["Tonka bean"], ["Woods", "Matcha", "Bourbon vanilla"]]);
    expect(settle(list({ unstructured: ["Woods", "Iris"] }), usual).notes.unstructured).toEqual(["Woods", "Iris"]);
  });
  test("a list nobody gives a pyramid for gets an estimated one, and says so", () => {
    const likely = likelyTier(pyramids);
    expect(estimate(list({ unstructured: ["Lavender", "Woods", "Rose oil", "Vanilla sugar", "Petrichor", "Bergamot"] }), likely))
      .toEqual({ estimated: true, notes: list({ top: ["Lavender", "Bergamot"], heart: ["Rose oil", "Petrichor"], base: ["Vanilla sugar"] }) });
  });
  test("a real pyramid is never estimated, and one tier alone stays a list", () => {
    const likely = likelyTier(pyramids), real = list({ top: ["Tonka bean"], unstructured: ["Rose"] }), short = list({ unstructured: ["Vanilla", "Tonka bean"] });
    expect(estimate(real, likely)).toEqual({ notes: real, estimated: false });
    expect(estimate(short, likely)).toEqual({ notes: short, estimated: false });
  });
  test("the brand's pyramid counts only when it has every tier", () => {
    const page = { key_notes: ["Bergamot", "Pear", "Vanilla"], key_tiers: ["top", "heart", "base"] };
    expect(brandPyramid(page)).toEqual(list({ top: ["Bergamot"], heart: ["Pear"], base: ["Vanilla"] }));
    expect(brandPyramid({ ...page, key_tiers: ["top", null, "base"] })).toBeNull();
    expect(brandPyramid(undefined)).toBeNull();
  });
  test("Jean Paul Gaultier's page gives its three tiers", () => {
    const page = { name: "Travel Spray Le Beau", typeOfPerfume: { name: "Eau de Toilette" }, genders: [{ name: "Man" }], notes: [{ title: "TOP NOTES", description: "Bergamot" }, { title: "BASE NOTES", description: "Santal wood" }, { title: "HEART NOTES", description: "Coconut and Fig accord" }] };
    expect(READERS.gaultier.parse(JSON.stringify(page))).toMatchObject({ name: "Le Beau", concentration: "Eau de Toilette", gender: "men", key_notes: ["Bergamot", "Sandalwood", "Coconut", "Fig"], key_tiers: ["top", "base", "heart", "heart"] });
  });
  test("same material, or not", () => {
    expect(materialOf("Lavandin")).toBe(materialOf("Provençal lavender"));
    for (const [a, b] of [["Orange", "Orange blossom"], ["Damask rose", "May rose"], ["Fig", "Fig leaf"]]) expect(materialOf(a)).not.toBe(materialOf(b));
  });
});

describe("only complete perfumes are shown", () => {
  const whole = { official_url: "https://brand.example/iris", image: { webp_720x900: "a.webp" }, notes: { top: ["Iris"] }, accords: ["Floral"] };
  test("each gap is counted", () => {
    expect(missing(whole)).toEqual([]);
    const { shown, held, gaps } = ready([whole, { ...whole, image: undefined }, { ...whole, notes: { top: [] }, image: {} }]);
    expect([shown.length, held.length, gaps]).toEqual([1, 2, { picture: 2, notes: 1 }]);
  });
});

describe("only perfumes still on the market are shown", () => {
  test("the brand's own page is proof, and so is a shop in market.json", () => {
    expect(marketStatus({ slug: "x", official_url: "https://brand.example/x" })).toBe("sold");
    expect(marketStatus({ slug: "chanel-comete" })).toBe("sold");
    expect(marketStatus({ slug: "x", image: { origin: "parfumo" } })).toBe("unknown");
  });
  test("a discontinued one stays off, even with a page on the brand's site", () => {
    const p = { slug: "dior-fahrenheit-32-eau-de-toilette", official_url: "https://brand.example/32", image: { webp_720x900: "a.webp" }, notes: { top: ["Mint"] }, accords: ["Fresh"] };
    expect(missing(p)).toEqual(["proof it's still sold"]);
  });
  test("every perfume is listed once, under a source we name", () => {
    const groups = [...Object.entries(market.sold), ...Object.entries(market.gone)];
    const slugs = groups.flatMap(([, list]) => list);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(groups.filter(([source]) => !market.sources[source]?.name)).toEqual([]);
  });
});

describe("brand profiles", () => {
  const url = "https://hiramgreen.com/products/hyde", fact = (value, said = value) => ({ value, said, url });
  const page = '<h1>Hyde</h1><p>Eau de parfum</p><p>Opens with p\u00e9pin de citron, a heart of birch tar, a base of labdanum</p><img src="//cdn.shopify.com/Hyde.png?v=1">';
  const note = (name, tier, said = name) => ({ name, tier, said, url });
  const profile = (over) => ({
    house: "Hiram Green", name: "Hyde", sold: { url }, concentration: fact("Eau de Parfum"), year: null, gender: null, perfumers: [], pyramid: "stated",
    notes: [note("Lemon", "top", "pépin de citron"), note("Birch tar", "heart"), note("Labdanum", "base")],
    accords: [{ family: "smoky_leather", because: ["Birch tar"] }, { family: "amber", because: ["Labdanum"] }],
    picture: { page: url, url: "https://cdn.shopify.com/Hyde.png?v=1", ok: true, issues: [], width: 1500, height: 1500 }, ...over,
  });
  const blocks = (over) => checkProfile(profile(over), (u) => (u === url ? page : null)).blocks;

  test("a complete profile passes, and what the page leaves out is only pointed at", () => {
    expect(blocks()).toEqual([]);
    expect(checkProfile(profile(), () => page).look).toContain("year not stated");
  });
  test("a fact its page doesn't state is refused", () => {
    expect(blocks({ year: fact(2018, "2018") })).toEqual(['year: its page doesn\'t say "2018"']);
    expect(blocks({ perfumers: [{ value: "A", said: "A", url: "https://elsewhere.com" }] })[0]).toContain("never read");
    expect(pageSays("<p>Rosewood</p>", "rose")).toBe(false);
  });
  test("a fact the person collected by hand counts, says so, and can't claim a page", () => {
    const year = { value: 2018, said: "2018", by_hand: true };
    expect(checkProfile(profile({ year }), () => page)).toMatchObject({ blocks: [], look: expect.arrayContaining(["from the file collected by hand, not checked on a page: year"]) });
    expect(blocks({ year: { ...year, url } })[0]).toContain("no address");
  });
  test("votes can't be filled in, and accords need a note", () => {
    expect(blocks({ sillage: 7 })[0]).toContain("only people's votes");
    expect(blocks({ accords: [{ family: "amber", because: ["Labdanum"] }, { family: "rose", because: ["Rose"] }] })).toEqual(["accord rose: no note in the pyramid supports it"]);
  });
  test("half a pyramid, a repeated note and an unchecked or foreign picture are held back", () => {
    expect(blocks({ notes: [note("Birch tar", "heart"), note("Labdanum", "base"), note("Labdanum", "heart")] })).toEqual(["note Labdanum: the same as Labdanum", "no top notes"]);
    expect(blocks({ picture: { page: url, url: "https://cdn.shopify.com/Other.png", height: 1500 } }).length).toBe(2);
  });
  test("the loader's record counts as sold and carries no ratings", () => {
    const r = toRecord(profile());
    expect([r.slug, r.notes.top, r.accords, r.ratings, marketStatus(r), missing(r)]).toEqual(["hiram-green-hyde-eau-de-parfum", ["Lemon"], ["Oriental", "Smoky"], {}, "sold", []]);
    expect(r.accord_strengths).toEqual([100, 85]);
  });
  test("a bestseller must be called one by the page", () => {
    expect(blocks({ bestseller: fact(true, "a heart of birch tar") })).toEqual(['bestseller: "a heart of birch tar" doesn\'t say so']);
  });
});

describe("estimates by fixed rules", () => {
  const p = { name: "Verve", notes: [{ name: "Lemon", tier: "top" }, { name: "Neroli", tier: "heart" }, { name: "Cedar", tier: "base" }], accords: [{ family: "citrus", because: ["Lemon"] }, { family: "white_floral", because: ["Neroli"] }, { family: "woody", because: ["Cedar"] }] };
  const bars = (over) => strengths({ ...p, ...over }).map((a) => [a.family, a.strength]);
  test("a deeper note counts more, unless the brand puts another first or names the perfume after it", () => {
    expect(bars()).toEqual([["woody", 100], ["white_floral", 85], ["citrus", 65]]);
    expect(bars({ says: { said: "Fresh fragrance family" } })[0]).toEqual(["citrus", 100]);
    expect(bars({ name: "Citrus Verve" })[0][1]).toBe(100);
    expect(bars({ accords: [...p.accords].reverse() })).toEqual(bars());
  });
  test("seasons and gender lean follow the accords, and the brand's word on gender wins", () => {
    expect(seasons([{ family: "aquatic", strength: 100 }])).toEqual(["summer"]);
    expect(seasons([{ family: "amber", strength: 100 }])).toEqual(["autumn", "winter"]);
    expect([genderLean("men", [{ family: "rose", strength: 100 }]), genderLean(null, [{ family: "rose", strength: 100 }]), genderLean(null, [{ family: "musky", strength: 100 }])]).toEqual(["men", "women", "unisex"]);
  });
  test("a perfume that suits every season says so, and light perfumes are for the day, rich ones for the evening", () => {
    const one = (family) => [{ family, strength: 100 }];
    expect(seasons(one("musky"))).toHaveLength(4);
    expect([one("citrus"), one("woody"), one("amber"), []].map((a) => occasion(a))).toEqual(["day", "both", "evening", null]);
    expect([occasion(one("white_floral")), occasion(one("white_floral"), "Extrait de Parfum")]).toEqual(["day", "both"]);
  });
  test("the page shows the season and occasion in words, and the price rounded up to ten euros", () => {
    const e = estimates({ house: { slug: "creed", name: "Creed" }, name: "Viking", concentration: null, accords: [{ key: "smoky", strength: 100 }] });
    expect([e.season, e.occasion]).toEqual([{ on: [false, false, true, true], word: "Autumn and winter" }, { on: [false, true], word: "Evenings out" }]);
    expect([roundedPrice(161), roundedPrice(280)]).toEqual([{ level: 2, word: "About €170" }, { level: 4, word: "About €280" }]);
  });
  test("popularity is a place among all perfumes: the house gives the level, and only a best-seller list goes above well known", () => {
    const big = { shops: { value: 1500 } }, level = (p, house) => popularity(p, { house }).level;
    expect([houseLevel(big), houseLevel({ countries: { value: 30 } }), houseLevel({ countries: { value: 20 } }), houseLevel({})]).toEqual([5, 3, 2, 1]);
    expect([level({ house: "Dior", name: "Sauvage" }), level({ house: "Dior", name: "Sauvage Elixir" }), level({ house: "Prada", name: "Paradoxe" })]).toEqual(["everywhere", "mainstream", "mainstream"]);
    expect([level({}, big), level({ exclusive: {} }, big), level({}, { countries: { value: 30 } }), level({}, { countries: { value: 20 } }), level({}, {})]).toEqual(["well known", "uncommon", "uncommon", "rare", "not known"]);
    expect(level({ house: "Someone Else", name: "Sauvage" }, { countries: { value: 5 } })).toBe("rare");
  });
  test("places that sell a house say more than its countries, and a size set by hand wins", () => {
    expect([houseLevel({ countries: { value: 67 } }), houseLevel({ countries: { value: 67 }, places: { value: 822 } }), houseLevel({ places: { value: 1400 }, shops: { value: 36 } }), houseLevel({ size: { value: 2 }, shops: { value: 1500 } })]).toEqual([4, 3, 4, 2]);
  });
  test("the site's estimates: a house, its lines, a strength with its own price, and nothing when we don't know", () => {
    const of = (house, name, concentration = null) => { const e = estimates({ house, name, concentration, accords: [] }); return [e.popularity?.word, e.price?.level]; };
    const chanel = { slug: "chanel", name: "Chanel" }, mp = { slug: "matiere-premiere", name: "Matière Première" };
    expect([of(chanel, "Allure"), of(chanel, "Sycomore"), of(chanel, "N°5"), of(chanel, "N°5 L'Eau")]).toEqual([["Well known", 2], ["Uncommon", 4], ["Mainstream", 2], ["Well known", 2]]);
    expect([of(mp, "Falcon Leather", "Eau de Parfum"), of(mp, "Falcon Leather", "Extrait de Parfum")]).toEqual([["Rare", 3], ["Rare", 4]]);
    expect(of({ slug: "giorgio-armani", name: "Giorgio Armani" }, "Armani Privé - Oud Royal")).toEqual(["Uncommon", 4]);
    expect([of({ slug: "serge-lutens", name: "Serge Lutens" }, "Chergui"), of({ slug: "new", name: "New" }, "One")]).toEqual([["Uncommon", undefined], [undefined, undefined]]);
  });
  test("every house fact says where it comes from, and no perfume is in two lines", () => {
    const facts = houseFacts;
    for (const [slug, h] of Object.entries(facts)) {
      const named = (h.lines ?? []).flatMap((l) => l.names ?? []);
      expect(new Set(named).size, slug).toBe(named.length);
      for (const f of [h.size, h.shops, h.places, h.countries, h.price, ...(h.lines ?? []).map((l) => l.price)].filter(Boolean)) expect(!!f.said && (!!f.url || f.by_hand === true), slug).toBe(true);
    }
  });
  test("small signs order perfumes inside a level and never change it", () => {
    const big = { shops: { value: 1500 } }, all = { bestseller: {}, year: { value: 1990 } };
    expect(popularity(all, { house: big, found: { forms: 5 }, year: 2026 })).toMatchObject({ level: "well known", score: 59 });
    expect(popularity({ year: { value: 2026 } }, { house: { countries: { value: 5 } }, year: 2026 }).score).toBe(5);
  });
});

describe("finding a brand's perfumes", () => {
  const u = (s, l = "en-gb") => `https://x.com/${l}/${s}.html`;
  const urls = [u("love-whisper-50ml-1120729"), u("love-whisper-50ml-1120729", "de-de"), u("love-whisper-15ml-1120924"), u("travel---leclat-1118800"), u("leclat-1118792"), u("velvet-oudh-body-cream-50ml-1120020"), u("velvet-oudh-candle-1120021"), u("intuitia-1119999"), u("about-us")];
  test("sizes are one perfume, nothing vanishes, and other products are skipped with the word that did it", () => {
    const f = sortProducts(urls);
    expect(f.perfumes.map((s) => [s.scent, s.countries])).toEqual([["love-whisper", 2], ["leclat", 1]]);
    expect(f.unsure.map((s) => s.scent)).toEqual(["intuitia"]);
    expect(f.skipped.map((s) => s.word)).toEqual(["body", "candle"]);
    expect(scentOf(u("velvet-oudh-eau-de-parfum-50ml-1120018"))).toBe("velvet-oudh");
  });
  test("a product on the perfume pages, or with a strength in its name, isn't skipped quietly", () => {
    expect(sortProducts([u("salt-air-1111111")], [u("salt-air-1111111", "de-de")]).unsure.length).toBe(1);
    expect(sortProducts([u("salt-air-eau-de-parfum-1111111")]).unsure.length).toBe(1);
  });
  test("each needs a profile or a reason", () => {
    const f = sortProducts(urls), profiles = [{ sold: { url: u("love-whisper-15ml-1120924") } }];
    expect(unexplained(f, profiles).map((s) => s.scent)).toEqual(["leclat", "intuitia"]);
    expect(unexplained(f, profiles, { "int*": "home", leclat: "discontinued" })).toEqual([]);
  });
  test("a shop's product sitemap comes first, and English countries before others", () => {
    expect(pickSitemaps(["https://x.com/sitemap_pages.xml", "https://x.com/sitemap_products_1.xml"])).toEqual(["https://x.com/sitemap_products_1.xml"]);
    expect(pickSitemaps(["https://x.com/lv-lv/a.xml", "https://x.com/en-gb/a.xml"], 1)).toEqual(["https://x.com/en-gb/a.xml"]);
  });
});

describe("a perfume the site already has", () => {
  const row = { slug: "h-hyde", name: "Hyde", concentration: null, launch_year: null, gender: "women", image_path: "h/h-hyde.webp", rating: 8, rating_votes: 3, longevity_score: null, sillage_score: null, source_url: "https://osmetheca.be/x", notes_estimated: true, houses: { name: "H" }, perfume_perfumers: [], perfume_accords: [{ family: "citrus", strength: 85 }, { family: "woody", strength: 100 }], perfume_notes: [["Lemon", "top"], ["Rose", "heart"], ["Cedar", "base"]].map(([name, position]) => ({ position, sort: 0, notes: { name } })) };
  const ours = { year: 2018, concentration: "Eau de Parfum", gender: "men", perfumers: ["A B"], notes: { top: ["Lemon"], heart: ["Rose"], base: ["Cedar", "Musk"] }, accords: ["Woody"], accord_strengths: [100], sold_url: "https://h.com/hyde", image: { webp_720x900: "x" } };
  test("gaps are filled, a stated pyramid replaces an estimate, and a different fact is only pointed at", () => {
    const { record, added, differs } = addTo(row, ours);
    expect([record.year, record.perfumers, record.gender, record.notes.base, record.notes_estimated, added.length, differs.length]).toEqual([2018, ["A B"], "women", ["Cedar", "Musk"], undefined, 4, 1]);
    expect(addTo(row, ours, { ours: true }).record.gender).toBe("men");
  });
  test("a list that would lose notes isn't loaded, and the site's rating, credit, bottle and address stay", () => {
    const { record, differs } = addTo(row, { ...ours, notes: { top: ["Lemon"], heart: ["Jasmine"], base: ["Cedar"] } });
    expect(record.notes.heart).toEqual(["Rose"]);
    expect(differs.some((d) => d.includes("jasmine"))).toBe(true);
    expect([record.ratings.scent, record.credit_url, record.image_path, record.slug, missing(record)]).toEqual([{ score_out_of_10: 8, votes: 3 }, "https://osmetheca.be/x", "h/h-hyde.webp", "h-hyde", []]);
    expect(fromSite(row).accord_strengths).toEqual([100, 85]);
    expect(onSiteAs([row], "h-hyde-eau-de-parfum", { name: "Hyde", concentration: { value: "Eau de Parfum" } })).toBe(row);
  });
});

describe("updating a brand", () => {
  const url = (n) => `https://x.com/en-gb/${n}.html`, page = (name, notes, price = 1) => `<meta name="description" content="${name} smells of ${notes}"><h1>${name}</h1><p>${notes}</p><p>${price}</p>`;
  const profile = (name, n, note) => ({ name, sold: { url: url(n), said: name }, notes: [{ name: note, tier: "top", said: note, url: url(n) }] });
  const [hyde, vale] = [profile("Hyde", "hyde-50ml-1000001", "Lemon"), profile("Vale", "vale-50ml-1000002", "Rose")];
  test("a price is no change, a lost note or a rewritten description is, and a missing page is gone", () => {
    const old = page("Hyde", "Lemon"), mark = markOf(old);
    expect(compare(hyde, page("Hyde", "Lemon", 2), mark).state).toBe("same");
    expect(compare(hyde, page("Hyde", "Pepper"), mark)).toEqual({ state: "changed", why: 'its page doesn\'t say this any more: note Lemon ("Lemon")' });
    expect(compare(hyde, page("Hyde", "Lemon and pepper"), mark).why).toBe("its description was rewritten");
    expect([compare(hyde, null).state, compare(hyde, "<h1>All perfumes</h1>").state]).toEqual(["gone", "gone"]);
  });
  test("what's new, moved, gone and unread, and only new or changed ones come up for review", () => {
    const memory = { profiles: [hyde, vale], left_out: { "old-*": "candle" }, marks: {} };
    const found = sortProducts([url("vale-50ml-2000002"), url("dusk-50ml-1000003"), url("old-one-50ml-1000004")]);
    const c = whatChanged(memory, found, new Map([[url("vale-50ml-1000002"), null]]));
    expect([c.new.map((n) => n.scent), c.changed.map((x) => [x.name, x.moved]), c.gone, c.unread.map((x) => x.name)]).toEqual([["dusk"], [["Vale", true]], [], ["Hyde"]]);
    expect(whatChanged(memory, sortProducts([]), new Map([[hyde.sold.url, null], [vale.sold.url, page("Vale", "Rose")]])).gone.map((g) => g.name)).toEqual(["Hyde"]);
    expect(toReview([hyde, vale, profile("Dusk", "dusk-50ml-1000003", "Oud")], memory, c).map((p) => p.name)).toEqual(["Vale", "Dusk"]);
  });
});

describe("bottle sizes", () => {
  /** A stand-in for the storage bucket: path to { body, updated_at }. */
  const bucketOf = (files) => {
    let clock = Date.parse("2026-12-29T00:00:00Z");
    return {
      files,
      async list(folder) {
        const prefix = folder ? `${folder}/` : "", names = new Map();
        for (const [k, f] of files) if (k.startsWith(prefix)) {
          const [name, ...rest] = k.slice(prefix.length).split("/");
          names.set(name, rest.length ? { name, id: null } : { name, id: k, updated_at: f.updated_at });
        }
        return { data: [...names.values()], error: null };
      },
      async download(k) { return { data: new Blob([files.get(k).body]), error: null }; },
      async upload(k, body) { files.set(k, { body, updated_at: new Date(clock += 1000).toISOString() }); return { error: null }; },
    };
  };
  const picture = () => sharp({ create: { width: 720, height: 900, channels: 4, background: { r: 200, g: 80, b: 60, alpha: 0.5 } } }).webp().toBuffer();

  test("makes every missing size once, leaves the bottle alone, and redoes a replaced one", async () => {
    const body = await picture();
    const bucket = bucketOf(new Map([["creed/aventus.webp", { body, updated_at: "2026-12-01T00:00:00Z" }]]));
    expect(await syncSizes(bucket, await houseFolders(bucket), { dryRun: true })).toBe(WIDTHS.length);
    expect(bucket.files.size).toBe(1);
    expect(await syncSizes(bucket, await houseFolders(bucket))).toBe(WIDTHS.length);
    expect(bucket.files.get("creed/aventus.webp").body).toBe(body);
    for (const w of WIDTHS) {
      const meta = await sharp(bucket.files.get(sizedKey("creed/aventus.webp", w)).body).metadata();
      expect([meta.format, meta.width, meta.hasAlpha]).toEqual(["webp", w, true]);
    }
    expect(await houseFolders(bucket)).toEqual(["creed"]);
    expect(await syncSizes(bucket, ["creed"])).toBe(0);
    bucket.files.get("creed/aventus.webp").updated_at = "2027-01-01T00:00:00Z";
    expect(await syncSizes(bucket, ["creed"], { dryRun: true })).toBe(WIDTHS.length);
  });

  test("the site asks for the files the script makes", () => {
    const at = "https://x.supabase.co/storage/v1/object/public/bottles/";
    for (const w of WIDTHS) expect(imageLoader({ src: `${at}creed/aventus.webp`, width: w })).toBe(at + sizedKey("creed/aventus.webp", w));
    expect(imageLoader({ src: `${at}creed/aventus.webp`, width: 2000 })).toBe(at + sizedKey("creed/aventus.webp", WIDTHS.at(-1)));
    expect(imageLoader({ src: "/notes/rose.160.webp", width: 192 })).toBe("/notes/rose.160.webp");
  });
});
