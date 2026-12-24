import type { Metadata } from "next";
import { getHome, getShelfPerfumes, listPerfumeSlugs } from "@/lib/catalog";
import { SHELF_BATCH } from "@/lib/shelf/types";
import { Sizes } from "./Sizes";

export const metadata: Metadata = { title: "Shelf sizes", robots: { index: false } };

async function samples() {
  "use cache";
  const slugs = (await listPerfumeSlugs()).slice(0, 3 * SHELF_BATCH);
  const found = (await Promise.all([0, 1, 2].map((i) => getShelfPerfumes(slugs.slice(i * SHELF_BATCH, (i + 1) * SHELF_BATCH))))).flat();
  const order = new Map(slugs.map((s, i) => [s, i]));
  return found.sort((a, b) => order.get(a.slug)! - order.get(b.slug)!);
}

/** The shelf with sample collections, from none to hundreds, to check how it looks at each size. */
export default async function ShelfSizes() {
  const [perfumes, { accords }] = await Promise.all([samples(), getHome()]);
  return <Sizes perfumes={perfumes} catalogue={accords} />;
}
