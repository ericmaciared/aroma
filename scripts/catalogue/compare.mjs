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

/**
 * perfume: the catalogue entry (from Parfumo). official and fragrantica: records matched to it, or undefined.
 * Who is believed first: the brand for facts about its own product, then Parfumo, then Fragrantica.
 * Ratings are each site's own votes, so they are never mixed.
 */
export function mergePerfume(perfume, { official, fragrantica } = {}, noteName = (n) => n) {
  const order = ["official", "parfumo", "fragrantica"];
  const claims = (pick) => ({ official: official && pick(official), parfumo: pick(perfume), fragrantica: fragrantica && pick(fragrantica) });
  const evidence = {};
  const settle = (field, picked, same) => {
    const { value, evidence: e } = decide(picked, order, same);
    if (e) evidence[field] = e;
    return value;
  };

  // A strength we know by a longer name ("Eau de Parfum Intense") is kept as it is.
  const concentration = settle("concentration", claims((r) => concentrationOf(r.concentration) ?? r.concentration ?? null));
  const year = settle("year", claims((r) => r.year ?? null));
  const perfumers = settle("perfumers", claims((r) => cleanPerfumers(r.perfumers)), samePeople) ?? [];
  // Brands sell by shelf ("for her") more than they describe, so theirs only fills a gap.
  const g = claims((r) => r.gender ?? null);
  const { value: gender, evidence: ge } = decide(g, ["parfumo", "fragrantica", "official"]);
  if (ge) evidence.gender = ge;

  const tidy = (r) => Object.fromEntries(TIERS.map((t) => [t, [...new Set((r?.notes?.[t] ?? []).map(noteName))]]));
  const key = [...new Set((official?.key_notes ?? []).map(noteName))];
  const ours = allNotes(perfume), theirs = allNotes(fragrantica);
  let notes = tidy(perfume), from = "parfumo";
  if (!ours.length && theirs.length) { notes = tidy(fragrantica); from = "fragrantica"; }
  else if (!ours.length && key.length) { notes = { top: [], heart: [], base: [], unstructured: key }; from = "official"; }
  const chosen = allNotes({ notes });
  if (chosen.length) {
    evidence.notes = { from };
    const has = (list, n) => list.some((x) => sameNote(x, n));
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
