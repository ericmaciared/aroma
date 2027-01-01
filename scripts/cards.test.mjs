import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { ACCORDS } from "../src/design/tokens.ts";
import { cardOf, isShown, leanWords, shownSlugs } from "../src/lib/catalog/cards.ts";
import { insight } from "../src/lib/shelf/insight.ts";

const DIR = new URL("../src/lib/catalog/copy/perfumes/", import.meta.url).pathname;
const words = (s) => s.trim().split(/\s+/).length;
const COLOR = /^#[0-9a-f]{6}$/;

describe("perfume cards", () => {
  test("every file is read, and no perfume is in two", () => {
    const slugs = readdirSync(DIR).flatMap((f) => Object.keys(JSON.parse(readFileSync(DIR + f, "utf8"))));
    expect(slugs.sort()).toEqual(shownSlugs().sort());
  });
  test.each(shownSlugs())("%s has what its page needs", (slug) => {
    const c = cardOf(slug);
    expect(words(c.tagline)).toBeLessThanOrEqual(10);
    // A full page rests on two people or more, a critic among them, and has its own section. A short one is two paragraphs.
    const full = c.critics >= 1 && c.critics + c.owners >= 2;
    expect(c.critics + c.owners).toBeGreaterThan(0);
    expect(c.story.length).toBeGreaterThanOrEqual(full ? 3 : 1);
    expect(c.story.length).toBeLessThanOrEqual(full ? 4 : 2);
    if (full) expect(c.special).toBeDefined();
    expect(c.hero).toHaveLength(4);
    expect(c.day.colors).toHaveLength(4);
    for (const color of [...c.hero, ...c.day.colors]) expect(color).toMatch(COLOR);
    expect(c.day.steps).toHaveLength(3);
    for (const k of Object.keys(c.accords)) expect(ACCORDS).toContain(k);
    expect(c.wear.seasons.length).toBeGreaterThan(0);
    for (const s of c.wear.seasons) expect(["spring", "summer", "autumn", "winter"]).toContain(s);
    expect(["day", "evening", "both"]).toContain(c.wear.time);
    expect(["few people", "uncommon", "well known"]).toContain(c.wear.common);
    expect(["under 4 hours", "4 to 8 hours", "8 to 12 hours", "over 12 hours", null]).toContain(c.wear.lasts);
    expect(["quiet", "moderate", "loud", null]).toContain(c.wear.loudness);
    expect(c.wear.lean).toBeGreaterThanOrEqual(0);
    expect(c.wear.lean).toBeLessThanOrEqual(1);
    expect(c.price.eur).toBeGreaterThan(0);
    expect(c.price.ml).toBeGreaterThan(0);
    expect(c.sources.length).toBeGreaterThan(0);
    for (const s of c.sources) expect(s.url).toMatch(/^https:\/\//);
    // Three similar perfumes people can open, each named once.
    const next = c.next.map((n) => n.slug);
    expect(new Set(next).size).toBe(next.length);
    expect(next).not.toContain(slug);
    expect(next.filter(isShown).length).toBeGreaterThanOrEqual(3);
    if (c.special?.type === "pair") for (const i of c.special.items) expect(isShown(i.slug)).toBe(true);
  });
  test("no text is used on two pages", () => {
    const all = shownSlugs().flatMap((s) => { const c = cardOf(s); return [c.tagline, ...c.story, c.day.title, c.people.like, c.wear.leanWhy]; });
    expect(all.filter((t, i) => all.indexOf(t) !== i)).toEqual([]);
  });
  test("the lean in words", () => {
    expect([0.2, 0.38, 0.5, 0.58, 0.76].map(leanWords)).toEqual(["feminine", "a little feminine", "neither way", "a little masculine", "masculine"]);
  });
});

describe("what a perfume adds to a shelf", () => {
  const card = (slug, name, ...keys) => ({ slug, name, accords: keys.map((key, i) => ({ key, strength: 100 - i * 15 })) });
  const hyde = card("hyde", "Hyde", "smoky", "amber"), lira = card("lira", "Lira", "gourmand", "citrus");
  const near = (alike, shared = []) => [{ slug: "lira", name: "Lira", alike, shared }];
  test("says how close it is and what is new", () => {
    expect(insight(hyde, [lira], { closest: near(22), fresh: ["Birch tar", "Oakmoss", "Cassie"] }))
      .toBe("Nothing you own is much like it. The closest is Lira, only 22% alike. It would be your first smoky perfume. Nothing on your shelf has birch tar or oakmoss.");
    expect(insight(hyde, [lira], { closest: near(63, ["Vanilla", "Bergamot"]), fresh: ["Honey"] }))
      .toBe("It’s close to your Lira: 63% alike, with vanilla and bergamot in both. It would be your first smoky perfume. Nothing on your shelf has a honey note.");
  });
  test("knows when it's already there", () => {
    expect(insight(hyde, [hyde], { closest: [], fresh: [] })).toBe("You already have this one. It’s the only bottle on your shelf so far.");
    expect(insight(hyde, [hyde, lira], { closest: near(30), fresh: [] })).toBe("You already have this one. Nothing else you own is very close to it. The nearest is Lira, 30% alike.");
  });
});
