import { fixtureSlugs } from "./fixture";
import { supabaseHasCatalogue, supabaseSlugs } from "./supabase";

/*
 * Every perfume slug, kept in memory for the proxy, so a link to a perfume that doesn't exist gets a
 * real 404 straight away instead of the perfume page's loading state followed by "not found".
 * Refreshed every ten minutes, and sooner when a slug is missing, so new perfumes show up quickly.
 */
const FRESH_MS = 10 * 60 * 1000;
const RECHECK_MS = 60 * 1000;
let known: { slugs: Set<string>; at: number } | null = null;
let loading: Promise<void> | null = null;

async function load() {
  loading ??= (async () => {
    try {
      const db = process.env.CATALOG_SOURCE !== "fixture" && (await supabaseHasCatalogue());
      known = { slugs: new Set(db ? await supabaseSlugs() : fixtureSlugs()), at: Date.now() };
    } catch (e) {
      console.warn("Couldn't list perfume slugs; letting perfume pages decide", e);
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** False only when the slug is surely not a perfume. Unknown (the list couldn't load) counts as true. */
export async function perfumeExists(slug: string) {
  if (!known || Date.now() - known.at > FRESH_MS) await load();
  if (!known) return true;
  if (known.slugs.has(slug)) return true;
  if (Date.now() - known.at > RECHECK_MS) { await load(); return known.slugs.has(slug); }
  return false;
}
