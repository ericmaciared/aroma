import { accordLabel, type AccordKey } from "@/design/tokens";
import { noteArt, noteKind } from "./note-art";
import type { Accord, HouseRef } from "./types";

/**
 * "Find similar": which perfumes to suggest from one perfume, and how each differs.
 * The rules, and why they are what they are, are in docs/direction.md.
 */

/** What the comparison needs to know about a perfume. */
export type ScentRow = {
  slug: string;
  name: string;
  house: HouseRef;
  image: string | null;
  accords: Accord[];
  rating: number | null;
  votes: number;
  longevity: number | null;
  sillage: number | null;
  notes: { slug: string; name: string }[];
};

/** One accord in a comparison: how strong it is in the first perfume and in the suggestion, 0 to 100. */
export type Shift = { key: AccordKey; from: number; to: number };
export type Suggestion = {
  slug: string;
  name: string;
  house: string;
  image: string | null;
  accords: Accord[];
  /** How alike the two are, 0 to 100, the same in both directions. */
  alike: number;
  /** The difference in words, such as "Woodier. Fades sooner." */
  words: string;
  shifts: Shift[];
  /** Up to three notes people are likely to recognise. */
  notes: { name: string; art: string }[];
};
export type Branch = { title: string; line: string; picks: Suggestion[] };
export type Similar = {
  perfume: Pick<ScentRow, "slug" | "name" | "house" | "image" | "accords">;
  branches: Branch[];
};

/** A suggestion scores at least this, is rated at least this, by at least this many people. */
const CLOSE = 45, LIKED = 7.6, RATINGS = 30;
const MAX_BRANCHES = 6;
/** A twist needs a closer match, on a note that at least this share of perfumes has. */
const TWIST_CLOSE = 55, TWIST_SHARE = 0.075;

const FRESH: AccordKey[] = ["citrus", "aquatic", "green", "aromatic"];
const CLEAN: AccordKey[] = ["citrus", "aquatic", "green", "musky", "powdery", "aromatic"];
const HEAVY: AccordKey[] = ["amber", "smoky", "gourmand", "spicy"];

const strength = (p: ScentRow, ...keys: AccordKey[]) => p.accords.reduce((s, a) => s + (keys.includes(a.key) ? a.strength : 0), 0);
const accordsOf = (a: ScentRow, b: ScentRow) => [...new Set([...a.accords, ...b.accords].map((x) => x.key))];
const more = (a: ScentRow, b: ScentRow, ...keys: AccordKey[]) => strength(b, ...keys) - strength(a, ...keys);
/** Our own estimate, as we have no data on where people wear a perfume: clean accords that stay close, not rich ones that carry. */
const daytime = (p: ScentRow) => (strength(p, ...CLEAN) - strength(p, ...HEAVY)) / 100 - ((p.sillage ?? 7) - 7);

/** The ways b can differ from a: `by` is 0 for not at all and 1 for clearly. */
const DIFFERENCES: { title: string; line: string; occasion?: boolean; by: (a: ScentRow, b: ScentRow) => number }[] = [
  { title: "Sweeter", line: "More vanilla, caramel or honey", by: (a, b) => more(a, b, "gourmand") / 45 },
  { title: "Less sweet", line: "Drier, with the sugar turned down", by: (a, b) => -more(a, b, "gourmand") / 45 },
  { title: "Fresher", line: "More citrus, herbs or cool air", by: (a, b) => more(a, b, ...FRESH) / 80 },
  { title: "Warmer", line: "More amber and spice", by: (a, b) => more(a, b, "amber", "spicy") / 70 },
  { title: "Woodier", line: "More cedar, sandalwood or oud", by: (a, b) => more(a, b, "woody") / 55 },
  { title: "More floral", line: "Flowers come forward", by: (a, b) => more(a, b, "white", "rose") / 60 },
  { title: "Smokier", line: "A touch of leather or embers", by: (a, b) => more(a, b, "smoky") / 40 },
  { title: "Fruitier", line: "Riper and juicier", by: (a, b) => more(a, b, "fruity") / 55 },
  { title: "Softer", line: "Powder and clean skin", by: (a, b) => more(a, b, "powdery", "musky") / 60 },
  { title: "More for the office", line: "Cleaner, and it stays closer to you", occasion: true, by: (a, b) => ((b.sillage ?? 9) <= 7.3 ? (daytime(b) - daytime(a)) / 1.2 : 0) },
  { title: "More for the evening", line: "Richer, and people notice", occasion: true, by: (a, b) => ((b.sillage ?? 0) >= 7.6 ? (daytime(a) - daytime(b)) / 1.2 : 0) },
  { title: "Lasts longer", line: "Still there at the end of the day", by: (a, b) => ((b.longevity ?? 0) - (a.longevity ?? 9)) / 0.8 },
];

const COMPARATIVE: Record<AccordKey, string> = {
  citrus: "brighter", green: "greener", aquatic: "airier", white: "more floral", rose: "rosier", powdery: "more powdery", fruity: "juicier",
  gourmand: "sweeter", spicy: "spicier", woody: "woodier", amber: "warmer", smoky: "smokier", musky: "muskier", aromatic: "more herbal",
};
const PLAIN: Partial<Record<AccordKey, string>> = { white: "floral", gourmand: "sweet", amber: "warm", aromatic: "herbal", aquatic: "airy" };
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function inWords(a: ScentRow, b: ScentRow) {
  const changes = accordsOf(a, b).map((key) => ({ key, by: more(a, b, key) })).sort((x, y) => y.by - x.by);
  const up = changes.filter((x) => x.by >= 25).slice(0, 2).map((x) => COMPARATIVE[x.key]);
  const down = changes.filter((x) => x.by <= -25).slice(-1).map((x) => `less ${PLAIN[x.key] ?? accordLabel(x.key).toLowerCase()}`);
  const balance = [up.join(" and "), ...down].filter(Boolean).join(", ");
  const wear = a.longevity === null || b.longevity === null ? 0 : b.longevity - a.longevity;
  return `${balance ? sentence(balance) : "Almost the same balance"}.${wear >= 0.6 ? " Lasts longer." : wear <= -0.6 ? " Fades sooner." : ""}`;
}

/** Words that open many names without saying which line a perfume belongs to. */
const OPENERS = new Set(["le", "la", "les", "l", "un", "une", "the", "a", "eau", "de", "d", "des", "du", "armani", "prive", "emporio", "collection"]);
/** A perfume's line in its house: "Sauvage Elixir" and "Sauvage Parfum" are both dior/sauvage. */
function lineOf(p: ScentRow) {
  const words = p.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return `${p.house.slug}/${words.find((w) => !OPENERS.has(w)) ?? words[0] ?? p.slug}`;
}

/** Prepares the catalogue once, then answers for any perfume in it. */
export function similarity(rows: ScentRow[]) {
  const kinds = new Map(rows.map((r) => [r.slug, [...new Set(r.notes.map((n) => noteKind(n.slug)))]]));
  const lines = new Map(rows.map((r) => [r.slug, lineOf(r)]));
  const listed = new Map<string, number>();
  for (const list of kinds.values()) for (const k of list) listed.set(k, (listed.get(k) ?? 0) + 1);
  const withNotes = rows.filter((r) => r.notes.length > 0).length;
  const notesOf = (p: ScentRow) => kinds.get(p.slug)!;
  const count = (kind: string) => listed.get(kind) ?? 1;
  const rarity = (list: string[]) => list.reduce((s, k) => s + Math.log(1 + withNotes / count(k)), 0);

  /** 60 for the accords the two overlap on, 25 for shared notes (a rare one counts more) and 15 for how they last and carry. */
  function alike(a: ScentRow, b: ScentRow) {
    const keys = accordsOf(a, b);
    const total = (pick: (x: number, y: number) => number) => keys.reduce((s, k) => s + pick(strength(a, k), strength(b, k)), 0);
    const [na, nb] = [notesOf(a), notesOf(b)];
    const gap = (k: "longevity" | "sillage") => Math.abs((a[k] ?? 7) - (b[k] ?? 7));
    return Math.round(
      60 * (total(Math.min) / (total(Math.max) || 1)) +
      25 * ((2 * rarity(na.filter((k) => nb.includes(k)))) / (rarity(na) + rarity(nb) || 1)) +
      15 * Math.max(0, 1 - (gap("longevity") + gap("sillage")) / 4),
    );
  }

  const candidates = rows.filter((r) => r.image && r.accords.length > 0 && r.notes.length > 0 && r.votes >= RATINGS && (r.rating ?? 0) >= LIKED);

  type Scored = { row: ScentRow; score: number };
  function suggestion(p: ScentRow, { row, score }: Scored, twist?: string): Suggestion {
    const shifts = accordsOf(p, row).map((key) => ({ key, from: strength(p, key), to: strength(row, key) }))
      .sort((x, y) => Math.max(y.from, y.to) - Math.max(x.from, x.to)).slice(0, 6);
    const known = notesOf(row).filter((k) => noteArt(k)).sort((x, y) => Number(y === twist) - Number(x === twist) || count(y) - count(x)).slice(0, 3);
    return {
      slug: row.slug, name: row.name, house: row.house.name, image: row.image, accords: row.accords.slice(0, 3),
      alike: score, words: inWords(p, row), shifts, notes: known.map((k) => ({ name: sentence(k.replace(/-/g, " ")), art: noteArt(k)! })),
    };
  }

  function branches(p: ScentRow): Branch[] {
    if (!p.accords.length) return [];
    const mine = notesOf(p);
    const others = candidates.filter((o) => o.slug !== p.slug && lines.get(o.slug) !== lines.get(p.slug))
      .map((row) => ({ row, score: alike(p, row) })).sort((a, b) => b.score - a.score || b.row.votes - a.row.votes);
    const pool = others.filter((x) => x.score >= CLOSE);
    if (!pool.length)
      return others.length ? [{ title: "The nearest we have", line: "Nothing in the catalogue is very close", picks: others.slice(0, 2).map((x) => suggestion(p, x)) }] : [];

    /** One perfume per line on the whole map. The first of a branch sets the bar: the rest must be nearly as close. */
    const used = new Set<string>();
    const free = (x: Scored) => !used.has(lines.get(x.row.slug)!);
    const take = (list: Scored[], max: number) => {
      const out: Scored[] = [];
      for (const x of list) {
        if (out.length === max || (out.length && x.score < out[0].score - 8)) break;
        if (!free(x)) continue;
        out.push(x);
        used.add(lines.get(x.row.slug)!);
      }
      return out;
    };

    const result: Branch[] = [{ title: "Closest", line: "The highest matches overall", picks: take(pool, 3).map((x) => suggestion(p, x)) }];
    const found = DIFFERENCES.map((d) => ({ d, list: pool.filter((x) => free(x) && d.by(p, x.row) >= 0.8) }))
      .filter((x) => x.list.length).sort((a, b) => b.list[0].score - a.list[0].score);

    // Without this perfume's notes we can't say what another one adds.
    if (mine.length) {
      const names = p.notes.map((n) => n.name.toLowerCase());
      for (const x of pool) {
        if (x.score < TWIST_CLOSE) break;
        if (!free(x)) continue;
        const note = notesOf(x.row)
          .filter((k) => noteArt(k) && count(k) >= withNotes * TWIST_SHARE && !mine.includes(k) && !names.some((n) => n.includes(k.replace(/-/g, " "))))
          .sort((a, b) => count(a) - count(b))[0];
        if (!note) continue;
        result.push({ title: `A twist of ${note.replace(/-/g, " ")}`, line: "Similar, plus a note this one doesn’t have", picks: take([x], 1).map((y) => suggestion(p, y, note)) });
        break;
      }
    }
    // One guess at an occasion at most, then the clearest differences.
    for (const { d, list } of [...found.filter((x) => x.d.occasion).slice(0, 1), ...found.filter((x) => !x.d.occasion)]) {
      if (result.length === MAX_BRANCHES) break;
      const picks = take(list, 2);
      if (picks.length) result.push({ title: d.title, line: d.line, picks: picks.map((x) => suggestion(p, x)) });
    }
    return result;
  }

  return { alike, branches };
}
