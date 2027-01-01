import { cacheLife, cacheTag } from "next/cache";
import { ACCORDS, type AccordKey } from "@/design/tokens";
import { fixtureAll, fixtureEntity, fixtureEntityPerfumes, fixtureHome, fixtureIndex, fixturePerfume, fixtureScents, fixtureSearch, fixtureShelf, fixtureSlugs } from "./fixture";
import { catalogClient, supabaseAll, supabaseEntity, supabaseEntityPerfumes, supabaseHasCatalogue, supabaseHome, supabaseIndex, supabasePerfume, supabaseScents, supabaseSearch, supabaseShelf, supabaseSlugs } from "./supabase";
import type { EntityKind, PerfumeCard, SearchQuery, Sort } from "./types";

export * from "./types";
export { noteArt } from "./note-art";
export { syntheticAbout } from "./ingredients";
import { ingredientName, ingredientSlug } from "./ingredients";
export { WHEEL, anchor, blendAt, placePerfumes, type MapPoint } from "./map";
import { placePerfumes } from "./map";
import { cardOf, isShown } from "./cards";
export { globeNotes, originOf, placeOf, type GlobeNote, type Journey, type Leg } from "./world";
import { journeyOf } from "./world";
export type { Branch, Similar, Suggestion } from "./similar";
import { similarity, type ScentRow, type Similar } from "./similar";

/**
 * The catalogue for the site pages. Reads Supabase once it has perfumes, and the bundled
 * Chanel fixture until then (or always, with CATALOG_SOURCE=fixture). Results are cached
 * under the "catalog" tag and refreshed hourly: call revalidateTag("catalog") after a load.
 *
 * What pages read while a visitor waits uses "use cache: remote", which all of Vercel's servers share: plain
 * "use cache" is kept in one server's memory there, so the next visitor would wait for the database again.
 * What is only read while building a stored page stays with "use cache".
 */
async function fromSupabase() {
  if (process.env.CATALOG_SOURCE === "fixture") return false;
  return catalogueReady();
}

/** Checked once and cached, so an empty or unreachable Supabase doesn't slow every uncached query. */
async function catalogueReady() {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag("catalog");
  return supabaseHasCatalogue();
}

/**
 * Refreshed hourly in the background. The long expiry matters for quiet pages: visitors get the copy we
 * have at once while it refreshes, instead of waiting for the database when nobody came for a day.
 */
function cached() {
  cacheLife({ stale: 300, revalidate: 3600, expire: 30 * 24 * 3600 });
  cacheTag("catalog");
}

export async function getPerfume(slug: string) {
  "use cache";
  cached();
  // Finding it proves Supabase has the catalogue, which saves a new server the extra query to check.
  const found = process.env.CATALOG_SOURCE !== "fixture" && catalogClient() ? await supabasePerfume(slug).catch(() => null) : null;
  return found ?? ((await fromSupabase()) ? supabasePerfume(slug) : fixturePerfume(slug));
}

export async function searchPerfumes(query: SearchQuery) {
  "use cache: remote";
  cached();
  return (await fromSupabase()) ? supabaseSearch(query) : fixtureSearch(query);
}

export async function getHome() {
  "use cache: remote";
  cached();
  return (await fromSupabase()) ? supabaseHome() : fixtureHome();
}

/*
 * "Find similar" compares a perfume with the whole catalogue, which takes several queries to read. Each server keeps
 * it in memory for a while, so building many maps in a row reads it once.
 */
const SCENTS_MS = 10 * 60 * 1000;
type Scents = { rows: Map<string, ScentRow> } & ReturnType<typeof similarity>;
let scents: { at: number; ready: Promise<Scents> } | null = null;
function allScents() {
  if (scents && Date.now() - scents.at < SCENTS_MS) return scents.ready;
  const ready = (async () => {
    const real = await fromSupabase();
    const rows = real ? await supabaseScents() : fixtureScents();
    return { rows: new Map(rows.map((r) => [r.slug, r])), ...similarity(rows, real ? isShown : undefined) };
  })();
  const entry = { at: Date.now(), ready };
  scents = entry;
  ready.catch(() => { if (scents === entry) scents = null; });
  return ready;
}

/** The map of perfumes similar to one, or null when there is no such perfume. */
export async function getSimilar(slug: string): Promise<Similar | null> {
  "use cache";
  cached();
  const { rows, branches } = await allScents();
  const p = rows.get(slug);
  return p ? { perfume: { slug: p.slug, name: p.name, house: p.house, image: p.image, accords: p.accords }, branches: branches(p) } : null;
}

export type Next = { perfume: PerfumeCard; line: string; alike: number };
/** The perfumes a page sends people on to: the first ones its card names that are on the site, and how alike they are. */
export async function getNext(slug: string, limit = 3): Promise<Next[]> {
  "use cache";
  cached();
  const named = (cardOf(slug)?.next ?? []).filter((n) => isShown(n.slug)).slice(0, limit);
  if (!named.length) return [];
  const [{ rows, alike }, cards] = await Promise.all([allScents(), getShelfPerfumes(named.map((n) => n.slug))]);
  const from = rows.get(slug);
  return named.flatMap((n) => {
    const perfume = cards.find((c) => c.slug === n.slug), to = rows.get(n.slug);
    return perfume && from && to ? [{ perfume, line: n.line, alike: alike(from, to) }] : [];
  }).sort((a, b) => b.alike - a.alike);
}

/** A perfume's card in a grid, by slug, for the ones a page names. */
export async function getCards(slugs: string[]) {
  "use cache";
  cached();
  const cards = await getShelfPerfumes(slugs);
  return slugs.flatMap((s) => cards.find((c) => c.slug === s) ?? []);
}

export type OwnedMatch = { slug: string; name: string; alike: number; shared: string[] };
export type Against = { closest: OwnedMatch[]; /** Notes of this perfume that nothing owned has. */ fresh: string[] };
/** How a perfume compares with what someone owns. Not cached: every shelf is different, and the catalogue is already in memory. */
export async function compareWithShelf(slug: string, owned: string[]): Promise<Against | null> {
  const { rows, alike } = await allScents();
  const p = rows.get(slug);
  if (!p) return null;
  const names = (r: ScentRow) => new Map(r.notes.map((n) => [ingredientSlug(n.slug), ingredientName(n.slug, n.name)]));
  const mine = names(p), others = owned.filter((s) => s !== slug).flatMap((s) => rows.get(s) ?? []);
  const had = new Set(others.flatMap((r) => [...names(r).keys()]));
  return {
    closest: others.map((r) => { const theirs = names(r); return { slug: r.slug, name: r.name, alike: alike(p, r), shared: [...mine].filter(([k]) => theirs.has(k)).map(([, n]) => n) }; })
      .sort((a, b) => b.alike - a.alike || a.slug.localeCompare(b.slug)).slice(0, 3),
    fresh: [...mine].filter(([k]) => !had.has(k)).map(([, n]) => n),
  };
}

/** The perfumes on someone's shelf. Not cached: every shelf is a different list, and it's one query. */
export async function getShelfPerfumes(slugs: string[]) {
  return (await fromSupabase()) ? supabaseShelf(slugs) : fixtureShelf(slugs);
}

/** Every perfume with a bottle, placed on the accord wheel. */
export async function getMapPoints() {
  "use cache";
  cached();
  return placePerfumes((await fromSupabase()) ? await supabaseAll() : fixtureAll());
}

/** A perfume's notes on their way from where they grow to its house, for the notes globe; null when there is no such perfume. */
export async function getJourney(slug: string) {
  "use cache: remote";
  cached();
  const p = (await fromSupabase()) ? await supabasePerfume(slug) : fixturePerfume(slug);
  return p ? journeyOf(p) : null;
}

/** Every perfume slug, best known first: for the sitemap. */
export async function listPerfumeSlugs() {
  "use cache";
  cached();
  return (await fromSupabase()) ? supabaseSlugs() : fixtureSlugs();
}

/** A house, note or perfumer page's header, or null when there is no such one. */
export async function getEntity(kind: EntityKind, slug: string) {
  "use cache: remote";
  cached();
  return (await fromSupabase()) ? supabaseEntity(kind, slug) : fixtureEntity(kind, slug);
}

/** One page of a house's, note's or perfumer's perfumes. */
export async function getEntityPerfumes(kind: EntityKind, slug: string, sort: Sort, page: number) {
  "use cache: remote";
  cached();
  return (await fromSupabase()) ? supabaseEntityPerfumes(kind, slug, sort, page) : fixtureEntityPerfumes(kind, slug, sort, page);
}

/** Every house, note or perfumer with at least one perfume, A to Z: for /houses, /notes, /perfumers and the sitemap. */
export async function getIndex(kind: EntityKind) {
  "use cache";
  cached();
  return (await fromSupabase()) ? supabaseIndex(kind) : fixtureIndex(kind);
}

/** The page of a house, note or perfumer. */
export const entityHref = (kind: EntityKind, slug: string) => `/${kind}/${slug}`;

/** Reads /search's URL parameters into a query, dropping anything unknown. */
export function parseSearch(params: Record<string, string | string[] | undefined>): SearchQuery {
  const one = (k: string) => { const v = params[k]; return (Array.isArray(v) ? v[0] : v)?.trim() || undefined; };
  const accord = one("accord");
  const sort = one("sort");
  const page = Number(one("page"));
  return {
    q: one("q")?.slice(0, 100),
    accord: accord && (ACCORDS as string[]).includes(accord) ? (accord as AccordKey) : undefined,
    house: one("house"),
    concentration: one("concentration"),
    sort: sort === "newest" || sort === "name" ? (sort as Sort) : "popular",
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 500) : 1,
  };
}

/** A /search URL for a query; empty values are left out. */
export function searchHref(query: SearchQuery) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v && !(k === "sort" && v === "popular") && !(k === "page" && v === 1)) p.set(k, String(v));
  const s = p.toString();
  return s ? `/search?${s}` : "/search";
}

/** Which source the pages are reading right now: for the dev bar. */
export async function catalogSource(): Promise<"supabase" | "fixture"> {
  return (await fromSupabase()) ? "supabase" : "fixture";
}
