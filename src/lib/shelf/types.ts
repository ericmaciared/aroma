import type { NoteRef, PerfumeCard } from "@/lib/catalog/types";

/** Where a perfume stands with someone. "had" is a finished bottle. */
export type ShelfStatus = "have" | "want" | "tried" | "had";
export type ShelfItem = { status: ShelfStatus; /** When it was saved, in ms. */ at: number };
/** What the shelf needs to draw a perfume and compare it with others. */
export type ShelfPerfume = PerfumeCard & { notes: NoteRef[] };

/** The most perfumes /api/shelf describes in one request. */
export const SHELF_BATCH = 100;
