import { getShelfPerfumes } from "@/lib/catalog";
import { SHELF_BATCH } from "@/lib/shelf/types";

/** Describes the perfumes on a shelf. The shelf itself stays in the browser or the account; this only reads the public catalogue. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { slugs?: unknown } | null;
  const slugs = body?.slugs;
  if (!Array.isArray(slugs) || slugs.length > SHELF_BATCH || !slugs.every((s) => typeof s === "string" && /^[a-z0-9-]{1,200}$/.test(s)))
    return Response.json({ error: "Expected up to 100 perfume slugs." }, { status: 400 });
  return Response.json(slugs.length ? await getShelfPerfumes(slugs) : []);
}
