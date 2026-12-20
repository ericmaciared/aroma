import { fixtureIndex, fixtureSlugs } from "./fixture";
import { supabaseHasCatalogue, supabaseIndex, supabaseSlugs } from "./supabase";
import type { EntityKind } from "./types";

/*
 * Every perfume, house, note and perfumer slug, kept in memory for the proxy, so a link to a page that
 * doesn't exist gets a real 404 straight away instead of the page's loading state followed by "not found".
 * Refreshed every ten minutes, and sooner when a slug is missing, so new entries show up quickly.
 */
export type PageKind = "perfume" | EntityKind;
const KINDS: EntityKind[] = ["house", "note", "perfumer"];
const FRESH_MS = 10 * 60 * 1000;
const RECHECK_MS = 60 * 1000;
let known: { slugs: Record<PageKind, Set<string>>; at: number } | null = null;
let loading: Promise<void> | null = null;

async function load() {
  loading ??= (async () => {
    try {
      const db = process.env.CATALOG_SOURCE !== "fixture" && (await supabaseHasCatalogue());
      const [perfumes, ...entities] = await Promise.all([
        db ? supabaseSlugs() : fixtureSlugs(),
        ...KINDS.map(async (k) => (db ? await supabaseIndex(k) : fixtureIndex(k)).map((e) => e.slug)),
      ]);
      known = {
        slugs: { perfume: new Set(perfumes), ...Object.fromEntries(KINDS.map((k, i) => [k, new Set(entities[i])])) } as Record<PageKind, Set<string>>,
        at: Date.now(),
      };
    } catch (e) {
      console.warn("Couldn't list catalogue slugs; letting the pages decide", e);
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** False only when the slug is surely not a page of that kind. Unknown (the list couldn't load) counts as true. */
export async function pageExists(kind: PageKind, slug: string) {
  if (!known || Date.now() - known.at > FRESH_MS) await load();
  if (!known) return true;
  if (known.slugs[kind].has(slug)) return true;
  if (Date.now() - known.at > RECHECK_MS) { await load(); return known.slugs[kind].has(slug); }
  return false;
}
