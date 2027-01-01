import { geoDistance } from "d3-geo";
import type { AccordKey } from "@/design/tokens";
import world from "./copy/note-world.json";
import { entityCopy } from "./copy";
import { noteArt } from "./note-art";
import type { Perfume, Place } from "./types";

/*
 * The notes world globe at /notes/world: every note we know the origin of, with its places, and a
 * perfume's journey from those places to its house. Places and harvest months are in copy/notes.json;
 * copy/note-world.json gives each mapped note a name and accord colour, and maps the catalogue's
 * regional notes ("calabrian-bergamot") onto them, pinned to one place where the name says which.
 */

type World = { notes: Record<string, { name: string; accord: AccordKey }>; aliases: Record<string, string> };
const W = world as World;

/** A note on the globe, with everything its card shows. */
export type GlobeNote = {
  slug: string;
  name: string;
  accord: AccordKey;
  /** 160 px painting for the marker, 512 px for the card; null when it has none yet. */
  art: string | null;
  artLarge: string | null;
  origin: string | null;
  extraction: string | null;
  places: Place[];
  /** Whether a perfume on the site uses it, so it has a page. */
  used: boolean;
};

export function globeNotes(used: Set<string>): GlobeNote[] {
  return Object.entries(W.notes).map(([slug, { name, accord }]) => {
    const copy = entityCopy("note", slug);
    return {
      slug, name, accord, art: noteArt(slug), artLarge: noteArt(slug, 512),
      origin: copy.origin ?? null, extraction: copy.extraction ?? null, places: copy.places ?? [], used: used.has(slug),
    };
  }).filter((n) => n.places.length > 0).sort((a, b) => a.name.localeCompare(b.name));
}

/** The mapped note a catalogue note comes from, and the one place it names, if any. Null for synthetics and accords. */
export function originOf(slug: string): { note: string; places: Place[] } | null {
  const [note, place] = (W.notes[slug] ? slug : W.aliases[slug] ?? "").split("@");
  if (!note) return null;
  const places = entityCopy("note", note).places ?? [];
  const pinned = place ? places.filter((p) => p.name === place) : places;
  return pinned.length ? { note, places: pinned } : null;
}

/** Where an exact name such as "Sumatran benzoin" says it comes from, or null when it names no one place. */
export function placeOf(slug: string): string | null {
  const [, place] = (W.aliases[slug] ?? "").split("@");
  const p = place && originOf(slug)?.places[0];
  return p ? (p.name === p.country ? p.name : `${p.name}, ${p.country}`) : null;
}

const EARTH_KM = 6371;
export const distanceKm = (a: [number, number], b: [number, number]) => Math.round(geoDistance(a, b) * EARTH_KM);

/** One note's trip: from where it grows to the house. */
export type Leg = { note: string; name: string; tier: "top" | "heart" | "base" | "general"; art: string | null; accord: AccordKey; place: Place; km: number };
export type Journey = {
  perfume: { slug: string; name: string; house: string; image: string | null };
  home: { city: string; country: string; at: [number, number] };
  legs: Leg[];
  /** Notes with no place: synthetics and accords, by name. */
  lab: string[];
};

const PARIS = { city: "Paris", country: "France", at: [2.35, 48.86] as [number, number] };

/**
 * A perfume's notes, each from the first place it grows (or the place its name gives), on its way to the
 * house's city. A note listed twice, or two regional notes of the same place, travel once.
 */
export function journeyOf(p: Perfume): Journey {
  const house = entityCopy("house", p.house.slug);
  const home = house.city && house.at ? { city: house.city, country: house.country ?? "", at: house.at } : PARIS;
  const legs: Leg[] = [], lab: string[] = [], seen = new Set<string>();
  for (const tier of ["top", "heart", "base", "general"] as const) {
    // The exact names say where: "Sumatran benzoin" starts in Sumatra, not where benzoin usually comes from.
    for (const n of p.notes[tier].flatMap((x) => (x.variants?.length ? x.variants.map((v) => ({ slug: v.slug, name: x.name })) : [x]))) {
      const o = originOf(n.slug);
      if (!o) { if (!lab.includes(n.name)) lab.push(n.name); continue; }
      const place = o.places[0];
      const key = `${o.note}@${place.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      legs.push({ note: o.note, name: n.name, tier, art: noteArt(o.note), accord: W.notes[o.note].accord, place, km: distanceKm(place.at, home.at) });
    }
  }
  return { perfume: { slug: p.slug, name: p.name, house: p.house.name, image: p.image }, home, legs, lab };
}
