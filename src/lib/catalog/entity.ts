import type { Accord, Counted, Entity, EntityKind, HouseRef, NoteRef, PerfumeCard } from "./types";
import { noteArt } from "./note-art";
import { entityCopy } from "./copy";
import { originOf } from "./world";

/** One perfume as the entity summary sees it: its card, its notes (with the tier they sit in) and its perfumers. */
export type EntityRow = { card: PerfumeCard; notes: (NoteRef & { position: string })[]; perfumers: HouseRef[] };

/** How many paired notes, and perfumers or houses, an entity header lists. */
const LIST = { pairs: 5, people: 12 };

function tally<T extends { slug: string; name: string }>(items: T[], limit: number): Counted<T>[] {
  const counts = new Map<string, Counted<T>>();
  for (const item of items) {
    const seen = counts.get(item.slug);
    if (seen) seen.count++;
    else counts.set(item.slug, { ...item, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

/** The average of each accord across perfumes (missing counts as 0), strongest first, scaled to 100. Keeps the top six. */
export function accordProfile(cards: PerfumeCard[]): Accord[] {
  const sums = new Map<Accord["key"], number>();
  for (const c of cards) for (const a of c.accords) sums.set(a.key, (sums.get(a.key) ?? 0) + a.strength);
  const sorted = [...sums.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted[0]?.[1];
  if (!top) return [];
  return sorted.slice(0, 6).map(([key, sum]) => ({ key, strength: Math.max(4, Math.round((sum / top) * 100)) }));
}

/**
 * The header of a house, note or perfumer page, from its written copy and its perfumes (most rated first).
 * `self` is the entity's own record; for a note, pass its family.
 */
export function summarise(
  kind: EntityKind,
  self: { slug: string; name: string; family?: NoteRef["family"] },
  rows: EntityRow[],
  total: number,
): Entity {
  const cards = rows.map((r) => r.card);
  const years = cards.map((c) => c.year).filter((y): y is number => !!y);
  const copy = entityCopy(kind, self.slug);
  const note = kind === "note";
  const tiers = { top: 0, heart: 0, base: 0, general: 0 };
  if (note) for (const r of rows) for (const n of r.notes) if (n.slug === self.slug && n.position in tiers) tiers[n.position as keyof typeof tiers]++;
  // A note listed in two tiers of one perfume counts once.
  const pairs = note
    ? rows.flatMap((r) => [...new Map(r.notes.filter((n) => n.slug !== self.slug).map((n) => [n.slug, n])).values()])
        .map((n) => ({ slug: n.slug, name: n.name, family: n.family, art: n.art }))
    : [];

  return {
    kind, slug: self.slug, name: self.name, total,
    years: years.length ? [Math.min(...years), Math.max(...years)] : null,
    showcase: cards.filter((c) => c.image).slice(0, 3),
    description: copy.description ?? null,
    founded: copy.founded ?? null,
    country: copy.country ?? null,
    people: kind === "house" ? tally(rows.flatMap((r) => r.perfumers), LIST.people)
      : kind === "perfumer" ? tally(cards.map((c) => c.house), LIST.people) : [],
    family: note ? (self.family ?? null) : null,
    art: note ? noteArt(self.slug, 512) : null,
    accords: note ? accordProfile(cards) : [],
    pairs: tally(pairs, LIST.pairs),
    sample: rows.length,
    tiers: note ? tiers : null,
    origin: copy.origin ?? null,
    // A regional note ("calabrian-bergamot") shows the places of the note it comes from.
    places: copy.places ?? (note ? originOf(self.slug)?.places : null) ?? [],
    extraction: copy.extraction ?? null,
  };
}
