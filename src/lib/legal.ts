/**
 * What the legal pages (/privacy, /terms, /legal) need to know about who runs Aroma.
 *
 * Until `published` is true they are drafts: they open by their address, say they are drafts, stay out of
 * search engines, and nothing on the site links to them. To publish, fill in every null that applies, have the
 * text checked, set `updated` to that day and `published` to true.
 */
export const LEGAL = {
  published: false,
  updated: "2026-12-26",

  /** The person or company that runs Aroma, as it appears on official papers. */
  owner: null as string | null,
  /** Where people write about their data, corrections and rights. */
  email: null as string | null,
  /** The country Aroma is run from. Its law governs the terms. */
  country: null as string | null,
  /** That country's data protection authority. */
  authority: null as { name: string; url: string } | null,
  /** Shown in the legal notice. */
  address: null as string | null,
  taxId: null as string | null,

  /** The youngest someone can be to open an account. 16 is the highest age of digital consent in the EU. */
  minimumAge: 16,
};

export const LEGAL_PAGES = [
  { href: "/privacy", title: "Privacy" },
  { href: "/terms", title: "Terms" },
  { href: "/legal", title: "Legal notice" },
] as const;
