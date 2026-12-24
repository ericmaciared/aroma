/** What's written under a bottle. */
export type ShelfLabel = { slug: string; name: string; concentration: string | null; house: { name: string } };

/** The most perfumes /api/shelf describes in one request. */
export const SHELF_BATCH = 100;
