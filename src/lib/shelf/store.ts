"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { SHELF_BATCH, type ShelfItem, type ShelfPerfume, type ShelfStatus } from "./types";

/*
 * A visitor's shelf, shared by every component on the page.
 *
 * Signed out, it lives in this browser's localStorage. Signed in, it is read from and written to
 * Supabase as that person (row level security lets them change only their own rows). Whatever was saved
 * before signing in is moved to the account on the first load, without replacing what is already there.
 * Changes show at once and are undone if the save fails.
 */
export type ShelfState = {
  /** undefined until the nav has read the session, null when signed out. */
  user: string | null | undefined;
  ready: boolean;
  items: Record<string, ShelfItem>;
  loved: string[];
  /** Perfumes by slug as they load; null for one that is no longer in the catalogue. */
  details: Record<string, ShelfPerfume | null>;
  error: string | null;
};

const LOCAL = "aroma-shelf";
const DB_STATUS = { have: "have", want: "want", had: "had", tried: "sampled" } as const;
const FROM_DB: Record<string, ShelfStatus> = { have: "have", want: "want", had: "had", sampled: "tried" };

const INITIAL: ShelfState = { user: undefined, ready: false, items: {}, loved: [], details: {}, error: null };
let state = INITIAL;
const listeners = new Set<() => void>();
function set(patch: Partial<ShelfState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useShelf = () => useSyncExternalStore(subscribe, () => state, () => INITIAL);

// ---------- this browser ----------

type Saved = Pick<ShelfState, "items" | "loved">;
function readLocal(): Saved {
  const out: Saved = { items: {}, loved: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL) ?? "{}") as { items?: Record<string, ShelfItem>; loved?: unknown };
    for (const [slug, item] of Object.entries(raw.items ?? {}))
      if (item && item.status in DB_STATUS) out.items[slug] = { status: item.status, at: Number(item.at) || 0 };
    if (Array.isArray(raw.loved)) out.loved = raw.loved.filter((s): s is string => typeof s === "string");
  } catch {
    // Storage is blocked or holds something unreadable: start empty.
  }
  return out;
}
function writeLocal() {
  try {
    localStorage.setItem(LOCAL, JSON.stringify({ items: state.items, loved: state.loved }));
  } catch {
    set({ error: "This browser won't keep your shelf. Sign in to save it." });
  }
}
const isEmpty = (s: Saved) => !Object.keys(s.items).length && !s.loved.length;
/** Whether this browser holds a shelf from before signing in. */
export const hasLocalShelf = () => !isEmpty(readLocal());

if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => { if (e.key === LOCAL && state.user === null) set(readLocal()); });

// ---------- the account ----------

let client: SupabaseClient | null = null;
const db = () => (client ??= createClient());
function ok<T extends { error: { message: string } | null }>(res: T) {
  if (res.error) throw new Error(res.error.message);
  return res;
}

const ids = new Map<string, number>();
async function perfumeIds(slugs: string[]) {
  const missing = slugs.filter((s) => !ids.has(s));
  for (let i = 0; i < missing.length; i += SHELF_BATCH) {
    const { data } = ok(await db().from("perfumes").select("id, slug").in("slug", missing.slice(i, i + SHELF_BATCH)));
    for (const p of data ?? []) ids.set(p.slug, p.id);
  }
  return ids;
}

/** Moves a shelf saved before signing in to the account. Anything already there stays as it is. */
async function adoptLocal(user: string) {
  const local = readLocal();
  if (isEmpty(local)) return;
  const known = await perfumeIds([...new Set([...Object.keys(local.items), ...local.loved])]);
  const items = Object.entries(local.items).filter(([s]) => known.has(s))
    .map(([s, i]) => ({ user_id: user, perfume_id: known.get(s)!, status: DB_STATUS[i.status], created_at: new Date(i.at || Date.now()).toISOString() }));
  const likes = local.loved.filter((s) => known.has(s)).map((s) => ({ user_id: user, perfume_id: known.get(s)! }));
  if (items.length) ok(await db().from("collection_items").upsert(items, { onConflict: "user_id,perfume_id", ignoreDuplicates: true }));
  if (likes.length) ok(await db().from("likes").upsert(likes, { onConflict: "user_id,perfume_id", ignoreDuplicates: true }));
  localStorage.removeItem(LOCAL);
}

async function readAccount(user: string): Promise<Saved> {
  const [rows, likes] = await Promise.all([
    db().from("collection_items").select("status, created_at, perfume:perfumes!inner(id, slug)").eq("user_id", user).order("created_at"),
    db().from("likes").select("perfume:perfumes!inner(id, slug)").eq("user_id", user),
  ]);
  type Ref = { id: number; slug: string };
  const out: Saved = { items: {}, loved: [] };
  for (const r of (ok(rows).data ?? []) as unknown as { status: string; created_at: string; perfume: Ref }[]) {
    ids.set(r.perfume.slug, r.perfume.id);
    if (FROM_DB[r.status]) out.items[r.perfume.slug] = { status: FROM_DB[r.status], at: Date.parse(r.created_at) };
  }
  for (const r of (ok(likes).data ?? []) as unknown as { perfume: Ref }[]) {
    ids.set(r.perfume.slug, r.perfume.id);
    out.loved.push(r.perfume.slug);
  }
  return out;
}

/** Called by the nav once the server has read the session, and again after signing in or out. */
export async function setShelfUser(user: string | null) {
  if (user === state.user) return;
  if (!user) return set({ user, ready: true, error: null, ...readLocal() });
  set({ user, ready: false, error: null, items: {}, loved: [] });
  try {
    await adoptLocal(user);
    const saved = await readAccount(user);
    if (state.user === user) set({ ...saved, ready: true });
  } catch (e) {
    console.error("Shelf failed to load:", e);
    if (state.user === user) set({ error: "Your shelf didn't load. Refresh the page to try again." });
  }
}

/** Account writes run one after another, so quick taps land in the order they were made. */
let queue: Promise<void> = Promise.resolve();
function write(user: string, run: () => Promise<unknown>, undo: () => void) {
  queue = queue.then(async () => {
    try {
      await run();
    } catch (e) {
      console.error("Shelf change not saved:", e);
      if (state.user === user) { undo(); set({ error: "That didn't save. Check your connection and try again." }); }
    }
  });
}
async function idOf(slug: string) {
  const id = (await perfumeIds([slug])).get(slug);
  if (!id) throw new Error(`No perfume ${slug} in the database`);
  return id;
}

/** Puts a perfume on the shelf, moves it, or takes it off (null). */
export function setStatus(slug: string, status: ShelfStatus | null) {
  const { user, ready, items } = state;
  if (!ready) return;
  const before = items[slug];
  const next = { ...items };
  if (status) next[slug] = { status, at: before?.at ?? Date.now() };
  else delete next[slug];
  set({ items: next, error: null });
  if (!user) return writeLocal();
  write(user, async () => {
    const perfume_id = await idOf(slug);
    if (status) ok(await db().from("collection_items").upsert({ user_id: user, perfume_id, status: DB_STATUS[status] }, { onConflict: "user_id,perfume_id" }));
    else ok(await db().from("collection_items").delete().eq("user_id", user).eq("perfume_id", perfume_id));
  }, () => {
    if (state.items[slug] !== next[slug]) return; // Changed again since: that write decides.
    const back = { ...state.items };
    if (before) back[slug] = before; else delete back[slug];
    set({ items: back });
  });
}

export function setLoved(slug: string, on: boolean) {
  const { user, ready } = state;
  if (!ready) return;
  const apply = (v: boolean) => set({ loved: v ? [...state.loved.filter((s) => s !== slug), slug] : state.loved.filter((s) => s !== slug) });
  apply(on);
  set({ error: null });
  if (!user) return writeLocal();
  write(user, async () => {
    const perfume_id = await idOf(slug);
    if (on) ok(await db().from("likes").upsert({ user_id: user, perfume_id }, { onConflict: "user_id,perfume_id", ignoreDuplicates: true }));
    else ok(await db().from("likes").delete().eq("user_id", user).eq("perfume_id", perfume_id));
  }, () => { if (state.loved.includes(slug) === on) apply(!on); });
}

// ---------- what the perfumes look like ----------

const asked = new Set<string>();
async function loadDetails(slugs: string[]) {
  const missing = slugs.filter((s) => !asked.has(s));
  missing.forEach((s) => asked.add(s));
  for (let i = 0; i < missing.length; i += SHELF_BATCH) {
    const batch = missing.slice(i, i + SHELF_BATCH);
    try {
      const res = await fetch("/api/shelf", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slugs: batch }) });
      if (!res.ok) throw new Error(`/api/shelf answered ${res.status}`);
      const found = (await res.json()) as ShelfPerfume[];
      const details = { ...state.details };
      for (const s of batch) details[s] = found.find((p) => p.slug === s) ?? null;
      set({ details });
    } catch (e) {
      console.error("Shelf perfumes failed to load:", e);
      batch.forEach((s) => asked.delete(s));
      set({ error: "Some bottles didn't load. Refresh the page to try again." });
    }
  }
}

/** The perfumes for these slugs, in the same order, and whether they have all arrived. */
export function useShelfPerfumes(slugs: string[]) {
  const { details } = useShelf();
  const key = slugs.join(" ");
  useEffect(() => { if (key) void loadDetails(key.split(" ")); }, [key]);
  return {
    perfumes: slugs.map((s) => details[s]).filter((p): p is ShelfPerfume => !!p),
    loaded: slugs.every((s) => s in details),
  };
}

/** Slugs with a status, oldest first. */
export const withStatus = (items: ShelfState["items"], status: ShelfStatus) =>
  Object.keys(items).filter((s) => items[s].status === status).sort((a, b) => items[a].at - items[b].at);
