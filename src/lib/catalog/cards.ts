import type { AccordKey } from "@/design/tokens";
import casamorati from "./copy/perfumes/casamorati-1888.json";
import hiramGreen from "./copy/perfumes/hiram-green.json";
import matierePremiere from "./copy/perfumes/matiere-premiere.json";
import rituals from "./copy/perfumes/rituals.json";
import xerjoff from "./copy/perfumes/xerjoff.json";

/**
 * What we found out about a perfume by reading people who wore it: the standard card its page is built from. One file per house in
 * src/lib/catalog/copy/perfumes, by slug. What each field needs, and the tone, are in .claude/skills/add-brand/guidelines.md.
 *
 * A perfume without a card is hidden: it has no page, and no list, search or map shows it.
 */
export type Season = "spring" | "summer" | "autumn" | "winter";
type Where = { /** Where on the page it goes. After the day when left out. */ after?: "story" | "day" | "wear" };
/** The one section that belongs to this perfume alone. */
export type Special = Where & (
  | { type: "voices"; title: string; intro: string; items: { said: string; by: string }[] }
  | { type: "tiles"; title: string; intro: string; items: { where: string; line: string; color: string }[] }
  | { type: "sides"; items: { title: string; text: string; color: string }[] }
  | { type: "line"; text: string; colors: string[]; dark?: boolean }
  | { type: "pair"; title: string; intro: string; items: { slug: string; line: string }[] }
  | { type: "levels"; title: string; items: { name: string; text: string; level: number; color: string }[] }
  | { type: "notes"; title: string; intro: string });

export type Card = {
  /** What it smells of, in ten words or fewer. */
  tagline: string;
  /** How many critics and owners we read. A page with no critic says so. */
  critics: number;
  owners: number;
  /** Only when we trust it more than the year in the catalogue. */
  year?: number;
  /** Sources disagree on who made it, so the page doesn't say. */
  perfumerInDoubt?: boolean;
  /** Four colours down the top of the page. */
  hero: string[];
  story: string[];
  /** The notes behind each accord, in a few words. */
  accords: Partial<Record<AccordKey, string>>;
  /** Top, heart and base as you meet them, and four colours across them. */
  day: { title: string; colors: string[]; steps: { when: string; line: string }[]; note?: string };
  special?: Special;
  wear: {
    seasons: Season[];
    time: "day" | "evening" | "both";
    /** 0 feminine to 1 masculine. */
    lean: number;
    leanWhy: string;
    common: "few people" | "uncommon" | "well known";
    /** null: the people we read don't say, or don't agree. */
    lasts: "under 4 hours" | "4 to 8 hours" | "8 to 12 hours" | "over 12 hours" | null;
    loudness: "quiet" | "moderate" | "loud" | null;
    note?: string;
  };
  /** One bottle's price, tax included, where it's from and the year we saw it. */
  price: { eur: number; ml: number; from: string; year: number };
  people: { like: string; putOff: string | null; disagree?: string };
  /** Similar perfumes, closest first, each with how it differs. Hidden ones wait here until they have a card. */
  next: { slug: string; line: string }[];
  sources: { name: string; url: string }[];
};

const CARDS = { ...casamorati, ...hiramGreen, ...matierePremiere, ...rituals, ...xerjoff } as unknown as Record<string, Card>;

export const cardOf = (slug: string): Card | null => (Object.hasOwn(CARDS, slug) ? CARDS[slug] : null);
/** Whether a perfume is on the site. */
export const isShown = (slug: string) => Object.hasOwn(CARDS, slug);
export const shownSlugs = () => Object.keys(CARDS);

/** The lean in words. */
export const leanWords = (at: number) =>
  at < 0.3 ? "feminine" : at < 0.46 ? "a little feminine" : at <= 0.54 ? "neither way" : at < 0.7 ? "a little masculine" : "masculine";
