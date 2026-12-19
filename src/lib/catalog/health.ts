import data from "./fixture.json";
import { catalogClient } from "./supabase";

/**
 * What the catalogue looks like right now, for the dev page: which source the site reads and
 * why, how big it is, and which perfumes are missing something. Not cached: always live.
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

export type GapRow = { slug: string; name: string; house: string };
export type CatalogHealth = {
  source: "supabase" | "fixture";
  reason: string;
  supabase: { configured: boolean; reachable: boolean; error: string | null; projectRef: string | null };
  counts: { perfumes: number; houses: number; notes: number; perfumers: number; shops: number; offers: number };
  gaps: Record<Gap, GapRow[]>;
};

type Row = {
  slug: string; name: string; house: string; image: boolean; accords: number; notes: number;
  perfumers: number; rating: boolean; tagline: boolean; description: boolean;
};

function gapsOf(rows: Row[]): Record<Gap, GapRow[]> {
  const pick = (test: (r: Row) => boolean) => rows.filter(test).map(({ slug, name, house }) => ({ slug, name, house }));
  return {
    bottle: pick((r) => !r.image), accords: pick((r) => r.accords === 0), notes: pick((r) => r.notes === 0),
    rating: pick((r) => !r.rating), perfumers: pick((r) => r.perfumers === 0),
    tagline: pick((r) => !r.tagline), description: pick((r) => !r.description),
  };
}

function fixtureRows(): Row[] {
  const houses = new Map(data.houses.map((h) => [h.id, h.name]));
  const count = (list: { perfume_id: number }[], id: number) => list.filter((x) => x.perfume_id === id).length;
  return data.perfumes.map((p) => ({
    slug: p.slug, name: p.name, house: houses.get(p.house_id) ?? "", image: !!p.image_path,
    accords: count(data.perfume_accords, p.id), notes: count(data.perfume_notes, p.id), perfumers: count(data.perfume_perfumers, p.id),
    rating: p.rating !== null, tagline: !!p.tagline, description: !!p.description,
  }));
}

const fixtureCounts = () => ({
  perfumes: data.perfumes.length, houses: data.houses.length, notes: data.notes.length, perfumers: data.perfumers.length, shops: 0, offers: 0,
});

const projectRef = (url?: string) => url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;

export async function catalogHealth(): Promise<CatalogHealth> {
  const db = catalogClient();
  const forced = process.env.CATALOG_SOURCE === "fixture";
  const supabase = { configured: !!db, reachable: false, error: null as string | null, projectRef: projectRef(process.env.NEXT_PUBLIC_SUPABASE_URL) };
  const fixture = (reason: string): CatalogHealth => ({ source: "fixture", reason, supabase, counts: fixtureCounts(), gaps: gapsOf(fixtureRows()) });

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

  const res = await db.from("perfumes")
    .select("slug, name, image_path, rating, tagline, description, house:houses!inner(name), perfume_accords(count), perfume_notes(count), perfume_perfumers(count)")
    .order("rating_votes", { ascending: false }).limit(10000);
  if (res.error) throw new Error(`Catalogue health query failed: ${res.error.message}`);
  type R = {
    slug: string; name: string; image_path: string | null; rating: number | null; tagline: string | null; description: string | null;
    house: { name: string }; perfume_accords: { count: number }[]; perfume_notes: { count: number }[]; perfume_perfumers: { count: number }[];
  };
  const rows = (res.data as unknown as R[]).map((r) => ({
    slug: r.slug, name: r.name, house: r.house.name, image: !!r.image_path,
    accords: r.perfume_accords[0]?.count ?? 0, notes: r.perfume_notes[0]?.count ?? 0, perfumers: r.perfume_perfumers[0]?.count ?? 0,
    rating: r.rating !== null, tagline: !!r.tagline, description: !!r.description,
  }));
  return {
    source: "supabase", reason: "Supabase has perfumes, so the site reads it.", supabase,
    counts: {
      perfumes: perfumes.count ?? 0, houses: houses.count ?? 0, notes: notes.count ?? 0,
      perfumers: perfumers.count ?? 0, shops: shops.count ?? 0, offers: offers.count ?? 0,
    },
    gaps: gapsOf(rows),
  };
}
