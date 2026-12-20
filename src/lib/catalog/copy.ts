import houses from "./copy/houses.json";
import notes from "./copy/notes.json";
import perfumers from "./copy/perfumers.json";
import type { EntityKind } from "./types";

/**
 * Written copy for house, note and perfumer pages, kept in src/lib/catalog/copy/*.json by slug,
 * like the note paintings. Anything missing simply isn't shown.
 */
export type EntityCopy = {
  description?: string;
  /** Houses */
  founded?: number;
  country?: string;
  /** Notes: where it comes from, and how it is made into a perfume material. */
  origin?: string;
  extraction?: string;
};

const COPY: Record<EntityKind, Record<string, EntityCopy>> = { house: houses, note: notes, perfumer: perfumers };

export const entityCopy = (kind: EntityKind, slug: string): EntityCopy => COPY[kind][slug] ?? {};
