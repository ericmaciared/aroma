import { en } from "./en";
import { es } from "./es";

/*
 * The text of the legal pages, one file per language.
 *
 * To add a language: copy en.ts, translate it, add it to LANGUAGES below, and add the three pages under src/app/<language>/
 * (copy src/app/es). A missing page, section or label is a type error.
 *
 * In any text: **bold**, [a link](https://...), links between these pages as /privacy, /terms or /legal (they stay in
 * the same language), and the details from src/lib/legal.ts as {owner}, {country}, {email}, {authority}, {age} and {site}.
 */
export type Block = string | { list: string[] } | { terms: [term: string, text: string][] };
export type Section = { title: string; body: Block[] };
export type Translation = {
  /** The language's own name, for the link to it. */
  language: string;
  labels: { updated: string; draft: string; pages: string; email: string; taxId: string; address: string };
  pages: { [P in LegalPageName]: { name: string; title: string; emphasis: string; lead: string; description: string; sections: { [S in keyof (typeof en)["pages"][P]["sections"]]: Section } } };
};

export const LANGUAGES = { en, es } satisfies Record<string, Translation>;
export type Language = keyof typeof LANGUAGES;
export const LEGAL_PAGES = ["privacy", "terms", "legal"] as const;
export type LegalPageName = (typeof LEGAL_PAGES)[number];

/** English has no prefix, like the rest of the site. */
export const legalHref = (page: LegalPageName, language: Language = "en") => (language === "en" ? `/${page}` : `/${language}/${page}`);
