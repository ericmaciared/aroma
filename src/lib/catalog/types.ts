import type { AccordKey } from "@/design/tokens";

/** Values of the accord_family enum in Postgres. */
export type DbFamily =
  | "citrus" | "green" | "aquatic" | "white_floral" | "rose" | "powdery" | "fruity"
  | "gourmand" | "spicy" | "woody" | "amber" | "smoky_leather" | "musky" | "aromatic";

const toKey: Partial<Record<DbFamily, AccordKey>> = { white_floral: "white", smoky_leather: "smoky" };
const toDb: Partial<Record<AccordKey, DbFamily>> = { white: "white_floral", smoky: "smoky_leather" };
export const familyToKey = (f: DbFamily) => (toKey[f] ?? f) as AccordKey;
export const keyToFamily = (k: AccordKey) => (toDb[k] ?? k) as DbFamily;

export type Accord = { key: AccordKey; strength: number };
export type HouseRef = { slug: string; name: string };
/** art: the note's illustration (160 px), or null when it has none yet. */
export type NoteRef = { slug: string; name: string; family: AccordKey | null; art: string | null };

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
  /** Out of 10, from aggregated community ratings. */
  rating: number | null;
  votes: number;
};

export type Perfume = PerfumeCard & {
  gender: "women" | "men" | "unisex" | null;
  tagline: string | null;
  description: string | null;
  perfumers: { slug: string; name: string }[];
  notes: { top: NoteRef[]; heart: NoteRef[]; base: NoteRef[]; general: NoteRef[] };
  /** Out of 10, from aggregated community ratings. */
  longevity: number | null;
  sillage: number | null;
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
