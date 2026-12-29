import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ACCORDS } from "@/design/tokens";
import { familyFromName, familyToKey, FEATURED, keyToFamily, PAGE_SIZE, type DbFamily, type Entity, type EntityKind, type EntitySummary, type Home, type NoteRef, type Perfume, type PerfumeCard, type SearchQuery, type SearchResult, type Sort } from "./types";
import { noteArt } from "./note-art";
import { SHOWCASE, summarise, type EntityRow } from "./entity";
import type { ScentRow } from "./similar";

/**
 * The catalogue read from Supabase. Catalogue data is public, so this uses a cookie-less
 * client: results can be cached and shared between visitors.
 */
let client: SupabaseClient | null = null;
export function catalogClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes("your-project-ref")) return null;
  return (client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
}

const imageUrl = (path: string | null) =>
  path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/bottles/${path}` : null;

type AccordRow = { family: DbFamily; strength: number };
const accords = (rows: AccordRow[]) =>
  [...rows].sort((a, b) => b.strength - a.strength).map((a) => ({ key: familyToKey(a.family), strength: a.strength }));

const CARD = "slug, name, launch_year, concentration, image_path, rating_votes, house:houses!inner(slug, name), perfume_accords(family, strength)";
type CardRow = {
  slug: string; name: string; launch_year: number | null; concentration: string | null; image_path: string | null;
  rating_votes: number; house: { slug: string; name: string }; perfume_accords: AccordRow[];
};
const toCard = (r: CardRow): PerfumeCard => ({
  slug: r.slug, name: r.name, house: r.house, year: r.launch_year, concentration: r.concentration,
  image: imageUrl(r.image_path), accords: accords(r.perfume_accords), votes: r.rating_votes,
});

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Catalogue query failed: ${res.error.message}`);
  return res.data as T;
}

/** Whether the Supabase catalogue has any perfumes yet. False when it isn't set up. */
export async function supabaseHasCatalogue() {
  const db = catalogClient();
  if (!db) return false;
  const { count, error } = await db.from("perfumes").select("id", { count: "exact", head: true });
  if (error) console.warn(`Supabase catalogue unavailable, using the fixture: ${error.message}`);
  return !error && (count ?? 0) > 0;
}

export async function supabasePerfume(slug: string): Promise<Perfume | null> {
  const db = catalogClient()!;
  const row = check(await db.from("perfumes").select(
    `${CARD}, gender, tagline, description, longevity_score, sillage_score, source_url, notes_estimated,
     perfume_perfumers(perfumer:perfumers(slug, name)),
     perfume_notes(position, sort, note:notes(slug, name, family))`,
  ).eq("slug", slug).maybeSingle()) as unknown as (CardRow & {
    gender: Perfume["gender"]; tagline: string | null; description: string | null;
    longevity_score: number | null; sillage_score: number | null; source_url: string | null; notes_estimated: boolean;
    perfume_perfumers: { perfumer: { slug: string; name: string } }[];
    perfume_notes: { position: string; sort: number; note: { slug: string; name: string; family: DbFamily | null } }[];
  }) | null;
  if (!row) return null;
  const notes = [...row.perfume_notes].sort((a, b) => a.sort - b.sort);
  const at = (pos: string): NoteRef[] => notes.filter((n) => n.position === pos)
    .map(({ note }) => ({ slug: note.slug, name: note.name, family: note.family ? familyToKey(note.family) : null, art: noteArt(note.slug) }));
  return {
    ...toCard(row), gender: row.gender, tagline: row.tagline, description: row.description,
    perfumers: row.perfume_perfumers.map((p) => p.perfumer),
    notes: { top: at("top"), heart: at("heart"), base: at("base"), general: at("general") }, notesEstimated: row.notes_estimated,
    longevity: row.longevity_score === null ? null : Number(row.longevity_score),
    sillage: row.sillage_score === null ? null : Number(row.sillage_score),
    sourceUrl: row.source_url,
  };
}

export async function supabaseSearch({ q, accord, house, concentration, sort = "popular", page = 1 }: SearchQuery): Promise<SearchResult> {
  const db = catalogClient()!;
  const rows = check(await db.rpc("search_perfumes", {
    q: q?.trim() || null, accord: accord ? keyToFamily(accord) : null, house: house || null,
    concentration: concentration || null, sort, page_size: PAGE_SIZE, page,
  })) as {
    slug: string; name: string; house_slug: string; house_name: string; launch_year: number | null; concentration: string | null;
    image_path: string | null; rating_votes: number; accords: AccordRow[]; total: number;
  }[];
  return {
    items: rows.map((r) => ({
      slug: r.slug, name: r.name, house: { slug: r.house_slug, name: r.house_name }, year: r.launch_year, concentration: r.concentration,
      image: imageUrl(r.image_path), accords: accords(r.accords), votes: r.rating_votes,
    })),
    total: Number(rows[0]?.total ?? 0), page, pageSize: PAGE_SIZE,
  };
}

export async function supabaseHome(): Promise<Home> {
  const db = catalogClient()!;
  // Accords are stored with strength by rank (100, 85, 70, ...), so 70 and up is the top three.
  const [featured, houses, total, ...families] = await Promise.all([
    db.from("perfumes").select(CARD).not("image_path", "is", null).order("rating_votes", { ascending: false }).limit(FEATURED),
    db.from("houses").select("slug, name, perfumes(count)").order("name"),
    db.from("perfumes").select("id", { count: "exact", head: true }),
    ...ACCORDS.map((k) => db.from("perfume_accords").select("perfume_id", { count: "exact", head: true }).eq("family", keyToFamily(k)).gte("strength", 70)),
  ]);
  return {
    featured: (check(featured) as unknown as CardRow[]).map(toCard),
    houses: (check(houses) as { slug: string; name: string; perfumes: { count: number }[] }[])
      .map((h) => ({ slug: h.slug, name: h.name, count: h.perfumes[0]?.count ?? 0 })).filter((h) => h.count > 0),
    accords: ACCORDS.map((key, i) => ({ key, count: families[i].count ?? 0 })).filter((a) => a.count > 0),
    total: total.count ?? 0,
  };
}

export async function supabaseSlugs(): Promise<string[]> {
  const db = catalogClient()!;
  // Read in pages: the Data API returns at most 1000 rows per request, whatever the limit asks for.
  const rows = await everyRow<{ slug: string }>((from, to) => db.from("perfumes").select("slug").order("rating_votes", { ascending: false }).order("slug").range(from, to));
  return rows.map((r) => r.slug);
}

export async function supabaseRelated(p: PerfumeCard, limit: number): Promise<PerfumeCard[]> {
  const db = catalogClient()!;
  const rows = check(await db.from("perfumes").select(CARD).eq("house.slug", p.house.slug).neq("slug", p.slug)
    .order("rating_votes", { ascending: false }).limit(limit));
  return (rows as unknown as CardRow[]).map(toCard);
}

/** Cards for the perfumes on someone's shelf, in no particular order. */
export async function supabaseShelf(slugs: string[]): Promise<PerfumeCard[]> {
  const db = catalogClient()!;
  return (check(await db.from("perfumes").select(CARD).in("slug", slugs)) as unknown as CardRow[]).map(toCard);
}

/** Every perfume with a bottle image, most rated first, for the scent map. */
export async function supabaseAll(): Promise<PerfumeCard[]> {
  const db = catalogClient()!;
  const rows = check(await db.from("perfumes").select(CARD).not("image_path", "is", null).order("rating_votes", { ascending: false }).limit(1000));
  return (rows as unknown as CardRow[]).map(toCard);
}

/** Every perfume, with only what "Find similar" compares. */
export async function supabaseScents(): Promise<ScentRow[]> {
  const db = catalogClient()!;
  type Row = Omit<CardRow, "launch_year" | "concentration"> & {
    longevity_score: number | null; sillage_score: number | null; perfume_notes: { note: { slug: string; name: string } }[];
  };
  const rows = await everyRow<Row>((from, to) => db.from("perfumes")
    .select("slug, name, image_path, rating_votes, longevity_score, sillage_score, house:houses!inner(slug, name), perfume_accords(family, strength), perfume_notes(note:notes(slug, name))")
    .order("slug").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: { message: string } | null }>);
  const number = (n: number | null) => (n === null ? null : Number(n));
  return rows.map((r) => ({
    slug: r.slug, name: r.name, house: r.house, image: imageUrl(r.image_path), accords: accords(r.perfume_accords),
    votes: r.rating_votes, longevity: number(r.longevity_score), sillage: number(r.sillage_score),
    notes: r.perfume_notes.map((n) => n.note),
  }));
}

// ---------- houses, notes and perfumers ----------

const TABLE = { house: "houses", note: "notes", perfumer: "perfumers" } as const;
/** The inner join that keeps only one entity's perfumes, aliased "m" so the full note and perfumer lists stay whole. */
const MATCH = {
  house: "m:houses!inner(slug)",
  note: "m:perfume_notes!inner(position, note:notes!inner(slug))",
  perfumer: "m:perfume_perfumers!inner(perfumer:perfumers!inner(slug))",
} as const;
const MATCH_SLUG = { house: "m.slug", note: "m.note.slug", perfumer: "m.perfumer.slug" } as const;
/** Up to this many of an entity's most rated perfumes make its portrait. */
const SUMMARY_ROWS = 1000;

/** Whether one page's slug is in the catalogue: a single indexed lookup. False when unsure. */
export async function supabaseHasSlug(kind: "perfume" | EntityKind, slug: string): Promise<boolean> {
  const db = catalogClient();
  if (!db) return false;
  const { data } = await db.from(kind === "perfume" ? "perfumes" : TABLE[kind]).select("slug").eq("slug", slug).maybeSingle();
  return !!data;
}

/** Every row of a table, read 1000 at a time (the Data API's page limit). */
async function everyRow<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await read(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

/** What each kind of page counts across its perfumes, and nothing else: a popular note is in hundreds of them. */
const COUNTED = {
  house: "perfume_perfumers(perfumer:perfumers(slug, name))",
  note: "notes_estimated, perfume_accords(family, strength), perfume_notes(position, note:notes(slug, name, family))",
  perfumer: "house:houses!inner(slug, name)",
} as const;

export async function supabaseEntity(kind: EntityKind, slug: string): Promise<Entity | null> {
  const db = catalogClient()!;
  const mine = (columns: string, count?: "exact") => db.from("perfumes").select(`${columns}, ${MATCH[kind]}`, { count })
    .eq(MATCH_SLUG[kind], slug).order("rating_votes", { ascending: false }).order("name");
  const [found, counted, best] = await Promise.all([
    db.from(TABLE[kind]).select(kind === "note" ? "slug, name, family" : "slug, name").eq("slug", slug).maybeSingle(),
    mine(`launch_year, ${COUNTED[kind]}`, "exact").limit(SUMMARY_ROWS),
    mine(CARD).not("image_path", "is", null).limit(SHOWCASE),
  ]);
  const self = check(found) as unknown as { slug: string; name: string; family?: DbFamily | null } | null;
  if (!self) return null;
  const rows = check(counted) as unknown as {
    launch_year: number | null;
    house?: { slug: string; name: string };
    notes_estimated?: boolean;
    perfume_accords?: AccordRow[];
    perfume_notes?: { position: string; note: { slug: string; name: string; family: DbFamily | null } }[];
    perfume_perfumers?: { perfumer: { slug: string; name: string } }[];
  }[];
  const entityRows: EntityRow[] = rows.map((r) => ({
    year: r.launch_year,
    house: r.house,
    accords: r.perfume_accords && accords(r.perfume_accords),
    notes: r.perfume_notes?.map(({ position, note }) => ({
      // "Where it sits" counts published pyramids only, not our estimates.
      position: r.notes_estimated ? "general" : position, slug: note.slug, name: note.name, family: note.family ? familyToKey(note.family) : null, art: noteArt(note.slug),
    })),
    perfumers: r.perfume_perfumers?.map((p) => p.perfumer),
  }));
  return summarise(kind, { slug: self.slug, name: self.name, family: self.family ? familyToKey(self.family) : null },
    entityRows, (check(best) as unknown as CardRow[]).map(toCard), counted.count ?? rows.length);
}

/** One page of an entity's perfumes. */
export async function supabaseEntityPerfumes(kind: EntityKind, slug: string, sort: Sort, page: number): Promise<SearchResult> {
  if (kind === "house") return supabaseSearch({ house: slug, sort, page });
  const db = catalogClient()!;
  let q = db.from("perfumes").select(`${CARD}, ${MATCH[kind]}`, { count: "exact" }).eq(MATCH_SLUG[kind], slug);
  q = sort === "name" ? q.order("name")
    : sort === "newest" ? q.order("launch_year", { ascending: false, nullsFirst: false }).order("name")
    : q.order("rating_votes", { ascending: false }).order("name");
  const res = await q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  return { items: (check(res) as unknown as CardRow[]).map(toCard), total: res.count ?? 0, page, pageSize: PAGE_SIZE };
}

/** Every house, note or perfumer that has at least one perfume, A to Z, with its perfume count. */
export async function supabaseIndex(kind: EntityKind): Promise<EntitySummary[]> {
  const db = catalogClient()!;
  const join = { house: "perfumes(count)", note: "perfume_notes(count)", perfumer: "perfume_perfumers(count)" }[kind];
  const rows = await everyRow((from, to) =>
    db.from(TABLE[kind]).select(`slug, name, ${kind === "note" ? "family, " : ""}${join}`).order("name").range(from, to)) as unknown as
    ({ slug: string; name: string; family?: DbFamily | null } & Record<string, { count: number }[]>)[];
  const key = join.split("(")[0];
  return rows
    .map((r) => ({ slug: r.slug, name: r.name, count: r[key][0]?.count ?? 0, family: r.family ? familyToKey(r.family) : kind === "note" ? familyFromName(r.name) : null }))
    .filter((r) => r.count > 0);
}
