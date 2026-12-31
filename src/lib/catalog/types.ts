import accordMap from "./accord-map.json";
import type { AccordKey } from "@/design/tokens";

/** Values of the accord_family enum in Postgres. */
export type DbFamily =
  | "citrus" | "green" | "aquatic" | "white_floral" | "rose" | "powdery" | "fruity"
  | "gourmand" | "spicy" | "woody" | "amber" | "smoky_leather" | "musky" | "aromatic";

const toKey: Partial<Record<DbFamily, AccordKey>> = { white_floral: "white", smoky_leather: "smoky" };
const toDb: Partial<Record<AccordKey, DbFamily>> = { white: "white_floral", smoky: "smoky_leather" };
export const familyToKey = (f: DbFamily) => (toKey[f] ?? f) as AccordKey;

/** A note's family from its name, by the first keyword of accord-map.json it contains: for notes the database has no family for. */
export function familyFromName(name: string): AccordKey | null {
  const n = name.toLowerCase();
  const hit = (accordMap.notes as [string, DbFamily][]).find(([k]) => n.includes(k));
  return hit ? familyToKey(hit[1]) : null;
}
export const keyToFamily = (k: AccordKey) => (toDb[k] ?? k) as DbFamily;

export type Accord = { key: AccordKey; strength: number };
export type HouseRef = { slug: string; name: string };
/** art: the note's illustration (160 px), or null when it has none yet. */
export type NoteRef = {
  slug: string; name: string; family: AccordKey | null; art: string | null;
  /** The exact names the source gives this ingredient, such as "Sumatran benzoin" for Benzoin, when they say more than its plain name. */
  variants?: { slug: string; name: string }[];
};

/** A perfume in a grid. */
export type PerfumeCard = {
  slug: string;
  name: string;
  house: HouseRef;
  year: number | null;
  concentration: string | null;
  /** Bottle cut-out URL, or null when there is no image yet. */
  image: string | null;
  /** Strongest first. */
  accords: Accord[];
  /** How many people rated it where the data came from. It only sorts "Best known": no grade is shown. */
  votes: number;
};

export type Perfume = PerfumeCard & {
  gender: "women" | "men" | "unisex" | null;
  tagline: string | null;
  description: string | null;
  perfumers: { slug: string; name: string }[];
  notes: { top: NoteRef[]; heart: NoteRef[]; base: NoteRef[]; general: NoteRef[] };
  /** Nobody publishes its pyramid: each note is in the tier it usually has. */
  notesEstimated: boolean;
  /** Out of 10, from aggregated community ratings. */
  longevity: number | null;
  sillage: number | null;
  /** The page to credit, for facts from a site that asks for it. */
  sourceUrl: string | null;
};

export type Sort = "popular" | "newest" | "name";
export type SearchQuery = { q?: string; accord?: AccordKey; house?: string; concentration?: string; sort?: Sort; page?: number };
export type SearchResult = { items: PerfumeCard[]; total: number; page: number; pageSize: number };

export type HouseSummary = HouseRef & { count: number };
/** An accord family and how many perfumes have it among their top three. */
export type AccordSummary = { key: AccordKey; count: number };
export type Home = { featured: PerfumeCard[]; houses: HouseSummary[]; accords: AccordSummary[]; total: number };
export const FEATURED = 9;

export const PAGE_SIZE = 24;
export const CONCENTRATIONS = ["Extrait de Parfum", "Parfum", "Eau de Parfum", "Eau de Toilette", "Eau de Cologne"];

/** A house, note or perfumer: each has a page listing its perfumes. */
export type EntityKind = "house" | "note" | "perfumer";
export type Counted<T> = T & { count: number };

/** An entity page's header: its written copy, plus what its perfumes say about it (best known first). */
export type Entity = {
  kind: EntityKind;
  slug: string;
  name: string;
  /** How many perfumes it has in the catalogue. */
  total: number;
  /** First and latest launch year, or null when no perfume has one. */
  years: [number, number] | null;
  /** Up to three of its best known perfumes with a bottle, for the header. */
  showcase: PerfumeCard[];
  /** Written copy from src/lib/catalog/copy, or null where there is none yet. */
  description: string | null;
  /** Houses: the year it was founded and its country. */
  founded: number | null;
  country: string | null;
  /** Houses: the perfumers behind it. Perfumers: the houses they worked for. Most perfumes first. */
  people: Counted<HouseRef>[];
  /** Notes: its family, painting (512 px), the accords of its perfumes, the notes it's paired with, where it sits, and how it's made. */
  family: AccordKey | null;
  art: string | null;
  accords: Accord[];
  /** The notes most often listed with it; count out of `sample`, the perfumes the portrait was drawn from. */
  pairs: Counted<NoteRef>[];
  sample: number;
  tiers: { top: number; heart: number; base: number; general: number } | null;
  origin: string | null;
  /** Notes: where it is grown or found, for the origin map. */
  places: Place[];
  extraction: string | null;
};

/**
 * Where a note comes from: a place name, its country, the country's ISO 3166 numeric code (for the map),
 * [longitude, latitude], and the months (1 to 12) its crop is picked or its material gathered.
 */
export type Place = { name: string; country: string; id?: string; at: [number, number]; harvest?: number[] };

/** One entry on /houses, /notes or /perfumers. */
export type EntitySummary = { slug: string; name: string; count: number; family: AccordKey | null };
