/**
 * Who runs Aroma, for the legal pages (/privacy, /terms, /legal). The text itself is in src/content/legal, one file per language.
 *
 * Until `published` is true the pages are drafts: they open by their address, say they are drafts, stay out of
 * search engines, and nothing on the site links to them. To publish, have the text checked,
 * set `updated` to that day and `published` to true.
 */
export const LEGAL = {
  published: false,
  updated: "2026-12-26",

  /** The person or company that runs Aroma, as it appears on official papers. */
  owner: "Eric Macià Redondo",
  /** ISO code of the country Aroma is run from. Its law governs the terms. */
  country: "ES",
  /** That country's data protection authority. */
  authority: { name: "Agencia Española de Protección de Datos", url: "https://www.aepd.es" },
  /** Where people write about their data, corrections and rights. */
  email: "ericmaciared@gmail.com" as string | null,
  /** Only in the legal notice, and only shown once set. Spain asks for them when a site is an economic activity (LSSI, article 10): add them before Aroma earns anything. */
  address: null as string | null,
  taxId: null as string | null,

  /** The youngest someone can be to open an account. 14 is the age in Spain (LOPDGDD, article 7). */
  minimumAge: 14,
};
