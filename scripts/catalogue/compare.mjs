// Puts what each source says about one perfume side by side, decides each field, and keeps the
// reasons: which sources agree with the choice, and what the others said.
import { cleanPerfumers, concentrationOf, plain, sameNote } from "./standardize.mjs";

const TIERS = ["top", "heart", "base", "unstructured"];
export const allNotes = (r) => TIERS.flatMap((t) => r?.notes?.[t] ?? []);

/** The first source in `order` with a value wins; the rest are recorded as agreeing or not. */
function decide(claims, order, same = (a, b) => a === b) {
  const stated = order.filter((s) => claims[s] != null && !(Array.isArray(claims[s]) && !claims[s].length));
  if (!stated.length) return { value: null, evidence: null };
  const from = stated[0], value = claims[from];
  const others = stated.slice(1);
  const agree = others.filter((s) => same(claims[s], value));
  const differ = Object.fromEntries(others.filter((s) => !agree.includes(s)).map((s) => [s, claims[s]]));
  return { value, evidence: { from, agree, ...(Object.keys(differ).length ? { differ } : {}) } };
}
const samePeople = (a, b) => {
  const x = new Set(a.map(plain)), y = new Set(b.map(plain));
  return x.size === y.size && [...x].every((n) => y.has(n));
};

const signature = (notes) => [...new Set(allNotes({ notes }).map(plain))].sort().join("|");
/** Shops grouped by the list of notes they show: the same list in two shops has one origin, so it counts once. */
export function independentLists(shops, noteName = (n) => n) {
  const groups = new Map();
  for (const s of shops) {
    if (!allNotes(s).length) continue;
    const key = signature(Object.fromEntries(TIERS.map((t) => [t, (s.notes[t] ?? []).map(noteName)])));
    const group = groups.get(key);
    if (group) group.shops.push(s.shop);
    else groups.set(key, { shops: [s.shop], notes: s.notes });
  }
  return [...groups.values()];
}

/**
 * perfume: the catalogue entry (from Parfumo). official and fragrantica: records matched to it, or undefined.
 * shops: the shop records matched to it.
 * Who is believed first: the brand for facts about its own product, then Parfumo, then shops, then Fragrantica.
 * Ratings are each site's own votes, so they are never mixed.
 */
export function mergePerfume(perfume, { official, fragrantica, shops = [] } = {}, noteName = (n) => n) {
  const order = ["official", "parfumo", ...shops.map((s) => s.shop), "fragrantica"];
  const claims = (pick) => ({ official: official && pick(official), parfumo: pick(perfume), fragrantica: fragrantica && pick(fragrantica), ...Object.fromEntries(shops.map((s) => [s.shop, pick(s)])) });
  const evidence = {};
  const settle = (field, picked, same) => {
    const { value, evidence: e } = decide(picked, order, same);
    if (e) evidence[field] = e;
    return value;
  };

  // A strength we know by a longer name ("Eau de Parfum Intense") is kept as it is.
  let concentration = settle("concentration", claims((r) => concentrationOf(r.concentration) ?? r.concentration ?? null));
  // Shops are careless about strength: when they are all we have and they disagree, leave it unknown.
  const e = evidence.concentration;
  if (e?.differ && shops.some((s) => s.shop === e.from)) {
    evidence.concentration = { from: null, agree: [], disputed: { [e.from]: concentration, ...e.differ } };
    concentration = null;
  }
  const year = settle("year", claims((r) => r.year ?? null));
  const perfumers = settle("perfumers", claims((r) => cleanPerfumers(r.perfumers)), samePeople) ?? [];
  // Brands and shops shelve by "for her" more than they describe, so theirs only fills a gap.
  const { value: gender, evidence: ge } = decide(claims((r) => r.gender ?? null), ["parfumo", "fragrantica", "official", ...shops.map((s) => s.shop)]);
  if (ge) evidence.gender = ge;

  const tidy = (r) => Object.fromEntries(TIERS.map((t) => [t, [...new Set((r?.notes?.[t] ?? []).map(noteName))]]));
  const has = (list, n) => list.some((x) => sameNote(x, n));
  const key = [...new Set((official?.key_notes ?? []).map(noteName))];
  const lists = independentLists(shops, noteName);
  const longest = [...lists].sort((a, b) => allNotes(b).length - allNotes(a).length)[0];
  const ours = allNotes(perfume), theirs = allNotes(fragrantica);
  let notes = tidy(perfume), from = "parfumo";
  if (!ours.length && theirs.length) { notes = tidy(fragrantica); from = "fragrantica"; }
  else if (!ours.length && longest) {
    notes = tidy(longest); from = longest.shops.join(" and ");
    // What the brand names itself always belongs.
    notes.unstructured.push(...key.filter((n) => !has(allNotes({ notes }), n)));
  } else if (!ours.length && key.length) { notes = { top: [], heart: [], base: [], unstructured: key }; from = "official"; }

  // A note that a list we already had is missing is added when two independent sources name it.
  const tiered = notes.top.length + notes.heart.length + notes.base.length > 0;
  const added = [];
  if (allNotes({ notes }).length) for (const l of lists) for (const t of TIERS) for (const n of (l.notes[t] ?? []).map(noteName)) {
    if (has(allNotes({ notes }), n)) continue;
    const support = lists.filter((x) => has(allNotes(x), n)).length + (has(key, n) ? 1 : 0);
    if (support < 2) continue;
    notes[tiered ? t : "unstructured"].push(n);
    added.push(n);
  }

  const chosen = allNotes({ notes });
  if (chosen.length) {
    evidence.notes = { from };
    if (added.length) evidence.notes.added = added;
    if (lists.length) {
      evidence.notes.shop_lists = lists.map((l) => l.shops);
      evidence.notes.only_shops = [...new Set(lists.flatMap((l) => allNotes(l)).map(noteName))].filter((n) => !has(chosen, n));
      evidence.notes.unconfirmed = chosen.filter((n) => [ours, theirs, key, ...lists.map(allNotes)].filter((l) => has(l, n)).length < 2);
    }
    if (from !== "official" && (key.length || official?.mentioned_notes?.length)) {
      const named = key.length ? key : official.mentioned_notes;
      evidence.notes.brand_confirms = named.filter((n) => has(chosen, n));
      evidence.notes.brand_adds = named.filter((n) => !has(chosen, n));
      if (!key.length) evidence.notes.brand_source = "prose";
    }
    if (from === "parfumo" && theirs.length) {
      evidence.notes.only_parfumo = chosen.filter((n) => !has(theirs, n));
      evidence.notes.only_fragrantica = theirs.map(noteName).filter((n) => !has(chosen, n));
    }
  }

  return {
    ...perfume, concentration, year, gender, perfumers, notes,
    ...(official ? { official_url: official.url, sizes_ml: official.sizes_ml ?? [] } : {}),
    evidence,
  };
}
