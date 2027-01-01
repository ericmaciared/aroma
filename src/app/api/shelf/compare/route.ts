import { compareWithShelf } from "@/lib/catalog";

const MOST = 2000;
const isSlug = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9-]{1,200}$/.test(s);

/** How one perfume compares with the ones someone owns. Nothing about the shelf is kept or logged. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { slug?: unknown; owned?: unknown } | null;
  if (!isSlug(body?.slug) || !Array.isArray(body.owned) || body.owned.length > MOST || !body.owned.every(isSlug))
    return Response.json({ error: "Expected a perfume's slug and the slugs owned." }, { status: 400 });
  const against = await compareWithShelf(body.slug, body.owned);
  return against ? Response.json(against) : Response.json({ error: "No such perfume." }, { status: 404 });
}
