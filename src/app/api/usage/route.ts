import { after } from "next/server";
import { adminClient } from "@/lib/admin";
import { listPerfumeSlugs } from "@/lib/catalog";
import { searchSubject, USAGE_EVENTS, type UsageEvent } from "@/lib/usage";

/** Adds one to an anonymous daily count. Does nothing where the service role key isn't set. */
export async function POST(request: Request) {
  // Browsers say where a request comes from; other sites can't add to the counts through a visitor.
  if (request.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403 });
  const body = (await request.json().catch(() => null)) as { event?: unknown; subject?: unknown } | null;
  const event = USAGE_EVENTS.find((e) => e === body?.event);
  if (!event || typeof body?.subject !== "string" || body.subject.length > 200) return new Response(null, { status: 400 });
  const given = body.subject;
  after(() => count(event, given));
  return new Response(null, { status: 204 });
}

async function count(event: UsageEvent, given: string) {
  const db = adminClient();
  if (!db) return;
  try {
    const search = event === "search" || event === "search_empty";
    const subject = search ? searchSubject(given) : (await listPerfumeSlugs()).includes(given) ? given : null;
    if (!subject) return;
    const { error } = await db.rpc("count_usage", { p_event: event, p_subject: subject });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("Usage not counted:", e);
  }
}
