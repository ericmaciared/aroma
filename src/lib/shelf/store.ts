"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PerfumeCard } from "@/lib/catalog/types";
import { createClient } from "@/lib/supabase/client";
import { countUsage } from "@/lib/usage";
import { SHELF_BATCH, type ShelfLabel } from "./types";

/*
 * A signed-in person's collection, shared by every component on the page.
 *
 * It is read from and written to Supabase as that person (row level security lets them change only their
 * own rows), and only once something on the page needs it. Changes show at once and are undone if the save fails.
 * A collection is the `collection_items` rows with the status "have"; the table's other statuses aren't used yet.
 */
export type ShelfState = {
  /** undefined until the nav has read the session, null when signed out. */
  user: string | null | undefined;
  ready: boolean;
  /** When each perfume was added, in ms, by slug. */
  items: Record<string, number>;
  /** Names by slug, which come with the collection: enough to lay out the shelf before its bottles load. */
  labels: Record<string, ShelfLabel>;
  /** Perfumes by slug as they load; null for one that is no longer in the catalogue. */
  details: Record<string, PerfumeCard | null>;
  error: string | null;
};

const INITIAL: ShelfState = { user: undefined, ready: false, items: {}, labels: {}, details: {}, error: null };
let state = INITIAL;
const listeners = new Set<() => void>();
function set(patch: Partial<ShelfState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The collection. Using it is what loads it. */
export function useShelf() {
  const shelf = useSyncExternalStore(subscribe, () => state, () => INITIAL);
  useEffect(() => { if (shelf.user) void load(shelf.user); }, [shelf.user]);
  return shelf;
}

// ---------- the account ----------

let client: SupabaseClient | null = null;
const db = () => (client ??= createClient());
function ok<T extends { error: { message: string } | null }>(res: T) {
  if (res.error) throw new Error(res.error.message);
  return res;
}

const ids = new Map<string, number>();
async function idOf(slug: string) {
  if (!ids.has(slug)) {
    const { data } = ok(await db().from("perfumes").select("id").eq("slug", slug).maybeSingle());
    if (!data) throw new Error(`No perfume ${slug} in the database`);
    ids.set(slug, data.id);
  }
  return ids.get(slug)!;
}

const add = async (user: string, slug: string) =>
  ok(await db().from("collection_items").upsert({ user_id: user, perfume_id: await idOf(slug), status: "have" }, { onConflict: "user_id,perfume_id" }));
const remove = async (user: string, slug: string) =>
  ok(await db().from("collection_items").delete().eq("user_id", user).eq("perfume_id", await idOf(slug)));

/** Called once the server has read the session, and again after signing in or out. */
export function setShelfUser(user: string | null) {
  if (user !== state.user) set({ user, ready: false, items: {}, error: null });
}

let loading: string | null = null;
async function load(user: string) {
  if (state.ready || loading === user) return;
  loading = user;
  try {
    const asked = takeAsked();
    if (asked) {
      await add(user, asked);
      countUsage("save", asked);
    }
    const { data } = ok(await db().from("collection_items").select("created_at, perfume:perfumes!inner(id, slug, name, concentration, house:houses!inner(name))").eq("user_id", user).eq("status", "have"));
    const items: ShelfState["items"] = {}, labels: ShelfState["labels"] = {};
    for (const r of (data ?? []) as unknown as { created_at: string; perfume: ShelfLabel & { id: number } }[]) {
      ids.set(r.perfume.slug, r.perfume.id);
      items[r.perfume.slug] = Date.parse(r.created_at);
      labels[r.perfume.slug] = r.perfume;
    }
    if (state.user === user) set({ items, labels, ready: true });
  } catch (e) {
    console.error("Collection failed to load:", e);
    if (state.user === user) set({ error: "Your collection didn't load. Refresh the page to try again." });
  } finally {
    if (loading === user) loading = null;
  }
}

/** Writes run one after another, so quick taps land in the order they were made. */
let queue: Promise<void> = Promise.resolve();

export function setOwned(slug: string, on: boolean) {
  const { user, ready, items } = state;
  if (!ready || !user) return;
  const before = items[slug];
  const place = (at: number | undefined) => {
    const next = { ...state.items };
    if (at === undefined) delete next[slug]; else next[slug] = at;
    set({ items: next });
  };
  const now = on ? Date.now() : undefined;
  place(now);
  set({ error: null });
  queue = queue.then(async () => {
    try {
      await (on ? add : remove)(user, slug);
      if (on) countUsage("save", slug);
    } catch (e) {
      console.error("Collection change not saved:", e);
      // If it has changed again since, that write decides.
      if (state.user === user && state.items[slug] === now) place(before);
      if (state.user === user) set({ error: "That didn't save. Check your connection and try again." });
    }
  });
}

// ---------- adding before signing in ----------

const ASKED = "aroma-add", HOUR = 3_600_000;

/** Remembers the perfume someone wanted to add while they go and sign in. */
export function askToAdd(slug: string) {
  try { localStorage.setItem(ASKED, JSON.stringify({ slug, at: Date.now() })); } catch { /* Storage is blocked: they press the button again after signing in. */ }
}
function takeAsked(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(ASKED) ?? "null") as { slug?: unknown; at?: unknown } | null;
    localStorage.removeItem(ASKED);
    return v && typeof v.slug === "string" && Date.now() - Number(v.at) < HOUR ? v.slug : null;
  } catch { return null; }
}

// ---------- what the perfumes look like ----------

const fetched = new Set<string>();
async function loadDetails(slugs: string[]) {
  const missing = slugs.filter((s) => !fetched.has(s));
  missing.forEach((s) => fetched.add(s));
  const batches = Array.from({ length: Math.ceil(missing.length / SHELF_BATCH) }, (_, i) => missing.slice(i * SHELF_BATCH, (i + 1) * SHELF_BATCH));
  await Promise.all(batches.map(async (batch) => {
    try {
      const res = await fetch("/api/shelf", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slugs: batch }) });
      if (!res.ok) throw new Error(`/api/shelf answered ${res.status}`);
      const found = new Map(((await res.json()) as PerfumeCard[]).map((p) => [p.slug, p]));
      set({ details: { ...state.details, ...Object.fromEntries(batch.map((s) => [s, found.get(s) ?? null])) } });
    } catch (e) {
      console.error("Bottles failed to load:", e);
      batch.forEach((s) => fetched.delete(s));
      set({ error: "Some bottles didn't load. Refresh the page to try again." });
    }
  }));
}

/** The newest `limit` bottles in the collection, newest first, once they have all loaded. */
export function useCollection(limit = Infinity) {
  const { user, ready, items, labels, details, error } = useShelf();
  const slugs = useMemo(() => Object.keys(items).sort((a, b) => items[b] - items[a]).slice(0, limit), [items, limit]);
  useEffect(() => { if (slugs.length) void loadDetails(slugs); }, [slugs]);
  const loaded = ready && slugs.every((s) => s in details);
  const perfumes = useMemo(
    () => (loaded ? slugs.flatMap((s) => details[s] ?? []) : []),
    [loaded, slugs, details],
  );
  return {
    user, perfumes, error,
    waiting: !error && user !== null && !loaded,
    /** The name of every bottle there is, known before the bottles load. */
    labels: useMemo(() => (ready ? Object.keys(items).flatMap((s) => labels[s] ?? details[s] ?? []) : undefined), [ready, items, labels, details]),
  };
}
