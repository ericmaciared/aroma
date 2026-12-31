// Brings the gouache note illustrations into the site.
// Usage: bun scripts/note-art.mjs <catalogue.json> <keyed-dir>
// <keyed-dir> holds <note>.160.webp and <note>.512.webp per canonical note (magenta keyed out).
// Copies them to public/notes/ and writes src/lib/catalog/note-art.json, which maps every note
// slug in the catalogue (e.g. "calabrian-bergamot", "rose-absolute") to the illustration it shares.
// Safe to re-run after each new batch of illustrations.
import fs from "node:fs";
import path from "node:path";

const [, , cataloguePath, keyedDir] = process.argv;
if (!cataloguePath || !keyedDir) throw new Error("usage: bun scripts/note-art.mjs <catalogue.json> <keyed-dir>");

const slug = (s) =>
  s.replace(/°/g, "o ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Origins and processing words don't change the illustration: "Calabrian bergamot" is bergamot.
const ORIGIN = /^(calabrian|italian|sicilian|bourbon|madagascan|madagascar|indonesian|turkish|bulgarian|damask|haitian|provençal|provencal|egyptian|indian|tunisian|moroccan|french|grasse|virginia|virginian|atlas|somalian|laotian|cambodian|mysore|australian|guatemalan|sri lankan|tahitian|mexican|spanish|siam|javanese|java|centifolia|may|sambac|tuscan|florentine|chinese|japanese|brazilian|paraguayan|ceylon|zanzibar|nepalese|corsican|omani|ugandan|ethiopian|new caledonian|tonkin|haiti|bulgaria|comorian|peruvian|venezuelan|sumatran|andalusian|argentinian|jamaican|nigerian|bangladeshi|balkan|greek|somali|finnish|croatian|ecuadorian)\s+/;
const SUFFIX = /\b(absolute|essence|essential oil|oil|accord|orpur|co2|extract|infusion|tincture|resinoid|heart)\b/g;
const MERGE = {
  cedarwood: "cedar", woods: "woody notes", "citrus fruits": "citrus notes", "orris root": "orris", mandarin: "mandarin orange",
  pepper: "black pepper", tonka: "tonka bean", "ylang ylang": "ylang-ylang", "jasmine sambac": "jasmine", "oak moss": "oakmoss",
  "vanilla bean": "vanilla", "green accord": "green notes", "marine accord": "marine notes", "sea notes": "marine notes",
  "amber wood": "amberwood", "guaiac wood": "gaiac wood", guaiacwood: "gaiac wood", "lily-of-the-valley": "lily of the valley",
  muguet: "lily of the valley", "rosa centifolia": "rose", ambrox: "ambroxan", "ambrette seed": "ambrette",
  "aquatic notes": "marine notes", "praliné": "praline", "white blossoms": "white flowers", "damask rose": "rose",
  "bulgarian damask rose": "rose", "turkish damask rose": "rose", "jasminum grandiflorum": "jasmine", "orris butter": "orris",
  "true lavender": "lavender", blossoms: "white flowers", "venezuelan tonka bean": "tonka bean", "iris pallida": "iris",
  "black leather": "leather", tangerine: "mandarin orange", "green pear": "pear",
};
const canon = (raw) => {
  let s = raw.replace(/[®™]/g, "").toLowerCase().trim().replace(SUFFIX, "").replace(/\s+/g, " ").replace(/^[\s,-]+|[\s,-]+$/g, "");
  const bare = s.replace(ORIGIN, "").trim();
  if (bare) s = bare;
  return MERGE[s] ?? s;
};

const available = new Set(fs.readdirSync(keyedDir).filter((f) => f.endsWith(".160.webp")).map((f) => f.slice(0, -".160.webp".length)));
fs.mkdirSync("public/notes", { recursive: true });
// Drop paintings that were pulled for a repaint, so a stale one never ships.
for (const f of fs.readdirSync("public/notes"))
  if (!available.has(f.replace(/\.(160|512)\.webp$/, ""))) fs.rmSync(path.join("public/notes", f));
for (const art of available)
  for (const size of [160, 512]) fs.copyFileSync(path.join(keyedDir, `${art}.${size}.webp`), path.join("public/notes", `${art}.${size}.webp`));

const catalogue = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
const names = new Set(catalogue.flatMap((p) => Object.values(p.notes ?? {}).flat()));
// The fixture's notes count too, so the offline site shows the same art.
const fixture = JSON.parse(fs.readFileSync("src/lib/catalog/fixture.json", "utf8"));
for (const n of fixture.notes) names.add(n.name);

const map = {};
for (const name of names) {
  const art = slug(canon(name));
  if (available.has(art)) map[slug(name)] = art;
}
const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync("src/lib/catalog/note-art.json", JSON.stringify(sorted, null, 2) + "\n");
console.log(`${available.size} illustrations, ${Object.keys(sorted).length} note slugs mapped`);
