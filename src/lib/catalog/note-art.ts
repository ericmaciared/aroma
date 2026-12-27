import map from "./note-art.json";

const art = map as Record<string, string>;

/** The kind of note a slug is, by the illustration it shares: "calabrian-bergamot" is a "bergamot". Its own slug when it has none. */
export const noteKind = (slug: string) => art[slug] ?? slug;

/** The gouache illustration for a note slug, at 160 or 512 px, or null when it has none yet. Written by scripts/note-art.mjs. */
export function noteArt(slug: string, size: 160 | 512 = 160): string | null {
  const name = art[slug];
  return name ? `/notes/${name}.${size}.webp` : null;
}
