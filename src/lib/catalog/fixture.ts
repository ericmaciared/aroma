import { ACCORDS } from "@/design/tokens";
import data from "./fixture.json";
import { ingredientName, ingredientSlug, toIngredients } from "./ingredients";
import { noteArt } from "./note-art";
import { familyToKey, FEATURED, PAGE_SIZE, type DbFamily, type Entity, type EntityKind, type EntitySummary, type Home, type Perfume, type PerfumeCard, type SearchQuery, type SearchResult, type Sort } from "./types";
import { SHOWCASE, summarise, type EntityRow } from "./entity";
import type { ScentRow } from "./similar";

/**
 * The catalogue read from src/lib/catalog/fixture.json: the same table rows Supabase holds,
 * joined in memory. Used until the Supabase catalogue has perfumes.
 */
const houses = new Map(data.houses.map((h) => [h.id, h]));
const notes = new Map(data.notes.map((n) => [n.id, n]));
const perfumers = new Map(data.perfumers.map((p) => [p.id, p]));

function card(p: (typeof data.perfumes)[number]): PerfumeCard {
  const h = houses.get(p.house_id)!;
  return {
    slug: p.slug, name: p.name, house: { slug: h.slug, name: h.name }, year: p.launch_year, concentration: p.concentration,
    image: p.image_path ? `/bottles/${p.image_path}` : null,
    accords: data.perfume_accords.filter((a) => a.perfume_id === p.id).sort((a, b) => b.strength - a.strength)
      .map((a) => ({ key: familyToKey(a.family as DbFamily), strength: a.strength })),
    votes: p.rating_votes,
  };
}

const cards = data.perfumes.map(card);
const byPopular = (a: PerfumeCard, b: PerfumeCard) => b.votes - a.votes || a.name.localeCompare(b.name);
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function fixturePerfume(slug: string): Perfume | null {
  const p = data.perfumes.find((x) => x.slug === slug);
  if (!p) return null;
  const pn = data.perfume_notes.filter((n) => n.perfume_id === p.id).sort((a, b) => a.sort - b.sort);
  const at = (pos: string) => toIngredients(pn.filter((n) => n.position === pos).map((n) => notes.get(n.note_id)!))
    .map((n) => ({ slug: n.slug, name: n.name, family: n.family ? familyToKey(n.family as DbFamily) : null, art: noteArt(n.slug), variants: n.variants }));
  return {
    ...card(p),
    gender: p.gender as Perfume["gender"], tagline: p.tagline, description: p.description,
    perfumers: data.perfume_perfumers.filter((x) => x.perfume_id === p.id).map((x) => perfumers.get(x.perfumer_id)!).map(({ slug, name }) => ({ slug, name })),
    notes: { top: at("top"), heart: at("heart"), base: at("base"), general: at("general") }, notesEstimated: false,
    longevity: p.longevity_score, sillage: p.sillage_score, sourceUrl: p.source_url,
  };
}

export function fixtureSearch({ q, accord, house, concentration, sort = "popular", page = 1 }: SearchQuery): SearchResult {
  const term = q?.trim() ? norm(q.trim()) : null;
  const noteText = (slug: string) => {
    const id = data.perfumes.find((p) => p.slug === slug)!.id;
    return data.perfume_notes.filter((n) => n.perfume_id === id).map((n) => norm(notes.get(n.note_id)!.name)).join(" ");
  };
  const items = cards
    .filter((c) => !house || c.house.slug === house)
    .filter((c) => !concentration || c.concentration === concentration)
    .filter((c) => !accord || c.accords.slice(0, 3).some((a) => a.key === accord))
    .filter((c) => !term || norm(c.name).includes(term) || norm(c.house.name).includes(term) || noteText(c.slug).includes(term))
    .sort(sort === "name" ? (a, b) => a.name.localeCompare(b.name) : sort === "newest" ? (a, b) => (b.year ?? 0) - (a.year ?? 0) : byPopular);
  return { items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: items.length, page, pageSize: PAGE_SIZE };
}

export function fixtureHome(): Home {
  const top3 = cards.flatMap((c) => c.accords.slice(0, 3).map((a) => a.key));
  return {
    featured: cards.filter((c) => c.image).sort(byPopular).slice(0, FEATURED),
    houses: data.houses.map((h) => ({ slug: h.slug, name: h.name, count: data.perfumes.filter((p) => p.house_id === h.id).length })),
    accords: ACCORDS.map((key) => ({ key, count: top3.filter((k) => k === key).length })).filter((a) => a.count > 0),
    total: cards.length,
  };
}

export const fixtureShelf = (slugs: string[]) => cards.filter((c) => slugs.includes(c.slug));
export const fixtureSlugs = () => data.perfumes.map((p) => p.slug);

export function fixtureRelated(p: PerfumeCard, limit: number): PerfumeCard[] {
  return cards.filter((c) => c.house.slug === p.house.slug && c.slug !== p.slug).sort(byPopular).slice(0, limit);
}

export const fixtureAll = (): PerfumeCard[] => cards.filter((c) => c.image);

export const fixtureScents = (): ScentRow[] => data.perfumes.map((p, i) => ({
  ...cards[i], longevity: p.longevity_score, sillage: p.sillage_score,
  notes: data.perfume_notes.filter((n) => n.perfume_id === p.id).map((n) => notes.get(n.note_id)!).map(({ slug, name }) => ({ slug, name })),
}));

// ---------- houses, notes and perfumers ----------

const noteRef = (id: number) => {
  const n = notes.get(id)!;
  const slug = ingredientSlug(n.slug);
  return { slug, name: ingredientName(n.slug, n.name), family: n.family ? familyToKey(n.family as DbFamily) : null, art: noteArt(slug) };
};
type Row = Required<EntityRow> & { card: PerfumeCard };
const rows: Row[] = data.perfumes.map((p, i) => ({
  card: cards[i], year: cards[i].year, house: cards[i].house, accords: cards[i].accords,
  notes: data.perfume_notes.filter((n) => n.perfume_id === p.id).sort((a, b) => a.sort - b.sort).map((n) => ({ ...noteRef(n.note_id), position: n.position })),
  perfumers: data.perfume_perfumers.filter((x) => x.perfume_id === p.id).map((x) => perfumers.get(x.perfumer_id)!).map(({ slug, name }) => ({ slug, name })),
}));

/** One of each ingredient, whatever names the sample gives it. */
const ingredients = [...new Map(data.notes.map((n) => [ingredientSlug(n.slug), { ...n, slug: ingredientSlug(n.slug), name: ingredientName(n.slug, n.name) }])).values()];
const TABLES = { house: data.houses, note: ingredients, perfumer: data.perfumers };
const matches = (kind: EntityKind, slug: string) => (r: Row) =>
  kind === "house" ? r.card.house.slug === slug
  : kind === "note" ? r.notes.some((n) => n.slug === slug)
  : r.perfumers.some((p) => p.slug === slug);

export function fixtureEntity(kind: EntityKind, slug: string): Entity | null {
  const self = (TABLES[kind] as { slug: string; name: string; family?: string | null }[]).find((x) => x.slug === slug);
  if (!self) return null;
  const mine = rows.filter(matches(kind, slug)).sort((a, b) => byPopular(a.card, b.card));
  return summarise(kind, { slug: self.slug, name: self.name, family: self.family ? familyToKey(self.family as DbFamily) : null },
    mine, mine.map((r) => r.card).filter((c) => c.image).slice(0, SHOWCASE), mine.length);
}

export function fixtureEntityPerfumes(kind: EntityKind, slug: string, sort: Sort, page: number): SearchResult {
  const items = rows.filter(matches(kind, slug)).map((r) => r.card)
    .sort(sort === "name" ? (a, b) => a.name.localeCompare(b.name) : sort === "newest" ? (a, b) => (b.year ?? 0) - (a.year ?? 0) : byPopular);
  return { items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: items.length, page, pageSize: PAGE_SIZE };
}

export function fixtureIndex(kind: EntityKind): EntitySummary[] {
  return (TABLES[kind] as { slug: string; name: string; family?: string | null }[])
    .map((x) => ({ slug: x.slug, name: x.name, count: rows.filter(matches(kind, x.slug)).length, family: x.family ? familyToKey(x.family as DbFamily) : null }))
    .filter((x) => x.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}
