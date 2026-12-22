import type { PerfumeCard } from "@/lib/catalog/types";

/** A bottle in someone's collection. */
export type ShelfPerfume = PerfumeCard & { /** When it was added, in ms. */ at: number };

/** The most perfumes /api/shelf describes in one request. */
export const SHELF_BATCH = 100;
