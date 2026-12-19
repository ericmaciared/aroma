import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ACCORDS } from "@/design/tokens";
import { familyToKey, FEATURED, keyToFamily, PAGE_SIZE, type DbFamily, type Home, type NoteRef, type Perfume, type PerfumeCard, type SearchQuery, type SearchResult } from "./types";
import { noteArt } from "./note-art";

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

const CARD = "slug, name, launch_year, concentration, image_path, rating, rating_votes, house:houses!inner(slug, name), perfume_accords(family, strength)";
type CardRow = {
  slug: string; name: string; launch_year: number | null; concentration: string | null; image_path: string | null;
  rating: number | null; rating_votes: number; house: { slug: string; name: string }; perfume_accords: AccordRow[];
};
const toCard = (r: CardRow): PerfumeCard => ({
  slug: r.slug, name: r.name, house: r.house, year: r.launch_year, concentration: r.concentration,
  image: imageUrl(r.image_path), accords: accords(r.perfume_accords), rating: r.rating === null ? null : Number(r.rating), votes: r.rating_votes,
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
    `${CARD}, gender, tagline, description, longevity_score, sillage_score, source_url,
     perfume_perfumers(perfumer:perfumers(slug, name)),
     perfume_notes(position, sort, note:notes(slug, name, family))`,
  ).eq("slug", slug).maybeSingle()) as unknown as (CardRow & {
    gender: Perfume["gender"]; tagline: string | null; description: string | null;
    longevity_score: number | null; sillage_score: number | null; source_url: string | null;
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
    notes: { top: at("top"), heart: at("heart"), base: at("base"), general: at("general") },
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
    image_path: string | null; rating: number | null; rating_votes: number; accords: AccordRow[]; total: number;
  }[];
  return {
    items: rows.map((r) => ({
      slug: r.slug, name: r.name, house: { slug: r.house_slug, name: r.house_name }, year: r.launch_year, concentration: r.concentration,
      image: imageUrl(r.image_path), accords: accords(r.accords), rating: r.rating === null ? null : Number(r.rating), votes: r.rating_votes,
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
      .map((h) => ({ slug: h.slug, name: h.name, count: h.perfumes[0]?.count ?? 0 })),
    accords: ACCORDS.map((key, i) => ({ key, count: families[i].count ?? 0 })).filter((a) => a.count > 0),
    total: total.count ?? 0,
  };
}

export async function supabaseSlugs(): Promise<string[]> {
  const db = catalogClient()!;
  const rows = check(await db.from("perfumes").select("slug").order("rating_votes", { ascending: false }).limit(10000)) as { slug: string }[];
  return rows.map((r) => r.slug);
}

export async function supabaseRelated(p: PerfumeCard, limit: number): Promise<PerfumeCard[]> {
  const db = catalogClient()!;
  const rows = check(await db.from("perfumes").select(CARD).eq("house.slug", p.house.slug).neq("slug", p.slug)
    .order("rating_votes", { ascending: false }).limit(limit));
  return (rows as unknown as CardRow[]).map(toCard);
}

/** Every perfume with a bottle image, most rated first, for the scent map. */
export async function supabaseAll(): Promise<PerfumeCard[]> {
  const db = catalogClient()!;
  const rows = check(await db.from("perfumes").select(CARD).not("image_path", "is", null).order("rating_votes", { ascending: false }).limit(1000));
  return (rows as unknown as CardRow[]).map(toCard);
}
