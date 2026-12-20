import houses from "./copy/houses.json";
import notes from "./copy/notes.json";
import perfumers from "./copy/perfumers.json";
import type { EntityKind, Place } from "./types";

/**
 * Written copy for house, note and perfumer pages, kept in src/lib/catalog/copy/*.json by slug,
 * like the note paintings. Anything missing simply isn't shown.
 */
export type EntityCopy = {
  description?: string;
  /** Houses: and the city it is based in, with its [longitude, latitude], where a perfume's journey ends. */
  founded?: number;
  country?: string;
  city?: string;
  at?: [number, number];
  /** Notes: where it comes from, and how it is made into a perfume material. */
  origin?: string;
  extraction?: string;
  places?: Place[];
};

const COPY = { house: houses, note: notes, perfumer: perfumers } as unknown as Record<EntityKind, Record<string, EntityCopy>>;

export const entityCopy = (kind: EntityKind, slug: string): EntityCopy => COPY[kind][slug] ?? {};
