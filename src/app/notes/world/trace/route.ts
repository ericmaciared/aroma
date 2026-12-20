import type { NextRequest } from "next/server";
import { getJourney, searchPerfumes } from "@/lib/catalog";

/*
 * For the globe's "Trace a perfume": ?q= finds perfumes by name, ?perfume= returns one perfume's journey.
 * Both read through the catalogue's cache.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("perfume");
  if (slug) {
    const journey = await getJourney(slug.slice(0, 200));
    return journey ? Response.json(journey) : Response.json({ error: "No such perfume" }, { status: 404 });
  }
  const q = params.get("q")?.trim().slice(0, 100);
  if (!q) return Response.json([]);
  const { items } = await searchPerfumes({ q, sort: "popular", page: 1 });
  return Response.json(items.slice(0, 6).map((p) => ({ slug: p.slug, name: p.name, house: p.house.name, concentration: p.concentration, image: p.image })));
}
