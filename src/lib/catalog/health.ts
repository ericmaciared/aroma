import type { AccordKey } from "@/design/tokens";
import data from "./fixture.json";
import { catalogClient } from "./supabase";
import { familyToKey, type DbFamily } from "./types";

/**
 * The catalogue as the dev dashboard sees it: which source the site reads and why, how big it
 * is, every perfume and note with what each is missing. Not cached: always live.
 */
export type Gap = "bottle" | "accords" | "notes" | "rating" | "tagline" | "description" | "perfumers";
export const GAPS: { key: Gap; label: string }[] = [
  { key: "bottle", label: "No bottle image" },
  { key: "accords", label: "No accords" },
  { key: "notes", label: "No notes" },
  { key: "rating", label: "No rating" },
  { key: "perfumers", label: "No perfumer" },
  { key: "tagline", label: "No tagline" },
  { key: "description", label: "No description" },
];

export type PerfumeRow = { slug: string; name: string; house: string; image: string | null; imagePath: string | null; gaps: Gap[] };
export type NoteRow = { slug: string; name: string; family: AccordKey | null; uses: number; image: string | null; imagePath: string | null };

export type CatalogHealth = {
  source: "supabase" | "fixture";
  reason: string;
  supabase: { configured: boolean; reachable: boolean; error: string | null; projectRef: string | null };
  /** Problems found while reading, such as a migration that hasn't run. */
  warnings: string[];
  counts: { perfumes: number; houses: number; notes: number; perfumers: number; shops: number; offers: number };
  perfumes: PerfumeRow[];
  notes: NoteRow[];
};

type Facts = {
  slug: string; name: string; house: string; imagePath: string | null; accords: number; notes: number;
  perfumers: number; rating: boolean; tagline: boolean; description: boolean;
};

function row(f: Facts, image: (p: string) => string): PerfumeRow {
  const gaps: Gap[] = [];
  if (!f.imagePath) gaps.push("bottle");
  if (!f.accords) gaps.push("accords");
  if (!f.notes) gaps.push("notes");
  if (!f.rating) gaps.push("rating");
  if (!f.perfumers) gaps.push("perfumers");
  if (!f.tagline) gaps.push("tagline");
  if (!f.description) gaps.push("description");
  return { slug: f.slug, name: f.name, house: f.house, imagePath: f.imagePath, image: f.imagePath ? image(f.imagePath) : null, gaps };
}

const storage = (bucket: string) => (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
const projectRef = (url?: string) => url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;

function fixtureCatalog() {
  const houses = new Map(data.houses.map((h) => [h.id, h.name]));
  const count = (list: { perfume_id: number }[], id: number) => list.filter((x) => x.perfume_id === id).length;
  const perfumes = data.perfumes.map((p) => row({
    slug: p.slug, name: p.name, house: houses.get(p.house_id) ?? "", imagePath: p.image_path,
    accords: count(data.perfume_accords, p.id), notes: count(data.perfume_notes, p.id), perfumers: count(data.perfume_perfumers, p.id),
    rating: p.rating !== null, tagline: !!p.tagline, description: !!p.description,
  }, (path) => `/bottles/${path}`));
  const notes = data.notes.map((n) => ({
    slug: n.slug, name: n.name, family: n.family ? familyToKey(n.family as DbFamily) : null,
    uses: data.perfume_notes.filter((x) => x.note_id === n.id).length, image: null, imagePath: null,
  })).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
  const counts = { perfumes: perfumes.length, houses: data.houses.length, notes: notes.length, perfumers: data.perfumers.length, shops: 0, offers: 0 };
  return { counts, perfumes, notes };
}

export async function catalogHealth(): Promise<CatalogHealth> {
  const db = catalogClient();
  const forced = process.env.CATALOG_SOURCE === "fixture";
  const supabase = { configured: !!db, reachable: false, error: null as string | null, projectRef: projectRef(process.env.NEXT_PUBLIC_SUPABASE_URL) };
  const warnings: string[] = [];
  const fixture = (reason: string): CatalogHealth => ({ source: "fixture", reason, supabase, warnings, ...fixtureCatalog() });

  if (!db) return fixture("Supabase isn't configured (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).");

  const head = (table: string) => db.from(table).select("*", { count: "exact", head: true });
  const [perfumes, houses, notes, perfumers, shops, offers] = await Promise.all(
    ["perfumes", "houses", "notes", "perfumers", "shops", "offers"].map(head),
  );
  if (perfumes.error) {
    supabase.error = perfumes.error.message;
    return fixture(forced ? "CATALOG_SOURCE=fixture is set." : "Supabase can't be reached, so the site falls back to the fixture.");
  }
  supabase.reachable = true;
  if (forced) return fixture("CATALOG_SOURCE=fixture is set, so Supabase is ignored.");
  if (!perfumes.count) return fixture("Supabase has no perfumes yet. Run the catalogue loader.");

  const [p, n] = await Promise.all([
    db.from("perfumes")
      .select("slug, name, image_path, rating, tagline, description, house:houses!inner(name), perfume_accords(count), perfume_notes(count), perfume_perfumers(count)")
      .order("rating_votes", { ascending: false }).limit(10000),
    db.from("notes").select("slug, name, family, image_path, perfume_notes(count)").limit(10000),
  ]);
  if (p.error) throw new Error(`Catalogue health query failed: ${p.error.message}`);
  type P = {
    slug: string; name: string; image_path: string | null; rating: number | null; tagline: string | null; description: string | null;
    house: { name: string }; perfume_accords: { count: number }[]; perfume_notes: { count: number }[]; perfume_perfumers: { count: number }[];
  };
  type N = { slug: string; name: string; family: DbFamily | null; image_path?: string | null; perfume_notes: { count: number }[] };
  let noteRows = n.data as N[] | null;
  if (n.error) {
    // notes.image_path arrives with the dev dashboard migration; read the notes without it until then.
    warnings.push("notes.image_path is missing: run supabase/migrations/20261219000001_dev_dashboard.sql.");
    const retry = await db.from("notes").select("slug, name, family, perfume_notes(count)").limit(10000);
    noteRows = (retry.data as N[] | null) ?? [];
  }
  const bottle = storage("bottles"), noteImage = storage("notes");
  return {
    source: "supabase", reason: "Supabase has perfumes, so the site reads it.", supabase, warnings,
    counts: {
      perfumes: perfumes.count ?? 0, houses: houses.count ?? 0, notes: notes.count ?? 0,
      perfumers: perfumers.count ?? 0, shops: shops.count ?? 0, offers: offers.count ?? 0,
    },
    perfumes: (p.data as unknown as P[]).map((r) => row({
      slug: r.slug, name: r.name, house: r.house.name, imagePath: r.image_path,
      accords: r.perfume_accords[0]?.count ?? 0, notes: r.perfume_notes[0]?.count ?? 0, perfumers: r.perfume_perfumers[0]?.count ?? 0,
      rating: r.rating !== null, tagline: !!r.tagline, description: !!r.description,
    }, bottle)),
    notes: (noteRows ?? []).map((r) => ({
      slug: r.slug, name: r.name, family: r.family ? familyToKey(r.family) : null, uses: r.perfume_notes[0]?.count ?? 0,
      imagePath: r.image_path ?? null, image: r.image_path ? noteImage(r.image_path) : null,
    })).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name)),
  };
}
