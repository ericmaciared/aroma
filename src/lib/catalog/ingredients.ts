import art from "./note-art.json";
import world from "./copy/note-world.json";

/*
 * Sources name the same ingredient in many ways: "Sumatran benzoin", "Siam benzoin", "Benzoin absolute". The catalogue keeps
 * each name as its source gives it. The site shows one plain ingredient, "Benzoin", with one page, and the exact name on hover.
 *
 * Origins and extraction words come off by rule, but only when what is left is an ingredient we know, so "Indian cress" and
 * "Russian leather" stay whole. The tables hold spellings, varieties of one plant and second names. Scents that differ
 * ("Pink pepper", "White musk", "Black cardamom") keep their own names.
 *
 * Rare synthetics go by what they smell of: "Habanolide" is Musk, and hovering says it is Habanolide. The few that people know by
 * name and that smell like no one ingredient (Ambroxan, Cashmeran, Iso E Super) keep theirs.
 * Each match comes from a published description, not from memory: look one up before adding it.
 */

const ORIGINS = ("african alaska alaskan amalfi american andalusian argentinian assam atlas australian balkan bangladeshi belgian bornean bourbon brazilian bulgarian burmese calabrian californian " +
  "cambodian caribbean ceylon ceylonese chinese colombian comorian comoros corsican croatian ecuadorian egyptian english ethiopian finnish florentine french grasse greek " +
  "guatemala guatemalan haitian himalayan honduran indian indonesian iranian isparta italian jamaican japanese java javanese kampot laotian lozere madagascan " +
  "madagascar malaysian matale mayotte mediterranean mexican moroccan mysore namibian nepalese new-caledonian nigerian north-african oceanian omani organic papua-new-guinean " +
  "paraguayan persian peruvian philippine provencal sao-tome siam siberian sicilian singapore singaporean somali somalian south-african spanish sri-lankan sumatran tahitian tarakan " +
  "texas thai tonkin tunisian turk turkish tuscan ugandan venezuelan vietnam vietnamese virginia virginian yemenite zanzibar zanzibari").split(" ");
const PROCESS = "absolute co2 concrete essence extract oil orpur resinoid tears".split(" ");

const table = (rows: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(rows).flatMap(([slug, others]) => others.split(" ").map((o) => [o, slug])));

/** Another way to write the same name. Hovering wouldn't tell anyone more, so these aren't kept as variants. */
const SPELLINGS = table({
  "absinthe": "absinth absinthe-wormwood wormwood",
  "ambrette": "ambrette-seed",
  "animalic-notes": "animal",
  "aniseed": "anise",
  "black-tea": "black-tea-leaves",
  "blackcurrant": "black-currant cassis",
  "cashmeran": "cashmeran-wood",
  "cashmere-wood": "cashmerwood",
  "cattleya-orchid": "catleya",
  "cedar": "cedarwood cedar-wood",
  "chamomile": "chamomile-flowers",
  "clove": "clove-bud",
  "cocoa": "cacao cocoa-bean",
  "copaiba-balsam": "copaiba copaiba-balm",
  "coriander": "coriander-seed",
  "daffodil": "daffodils",
  "elemi-resin": "elemi",
  "fir-balsam": "fir-balm balsam-fir",
  "frankincense": "frankincense-resin",
  "gaiac-wood": "guaiac-wood",
  "gurjun": "gurjan-balsam gurjum-balsam gurjun-balm gurjun-balsam",
  "liquorice": "licorice",
  "mahogany": "mahogany-wood",
  "mandarin-orange": "mandarin",
  "marine-notes": "marine-accord",
  "mint": "mint-leaves",
  "moss": "mosses",
  "oak-wood": "oakwood oak",
  "orange": "sweet-orange",
  "ozonic-notes": "ozone",
  "passion-fruit": "passionfruit",
  "pink-pepper": "pink-peppercorn",
  "rose": "roses",
  "sesame": "sesame-seeds",
  "tiare": "tiare-flower",
  "tolu-balm": "tolu-balsam",
  "vervain": "verbena",
});
/** Varieties, parts and second names, which hovering shows. */
const VARIETIES = table({
  "amyris": "amyris-sandalwood",
  "angelica": "angelica-root angelica-seed",
  "bergamot": "bergamot-zest",
  "bitter-orange": "bitter-orange-zest",
  "cade": "cade-juniper-wood cade-wood juniper-tar",
  "cooling-notes": "ice-accord",
  "cypriol": "nagarmotha",
  "fennel": "fennel-seed sweet-fennel",
  "frankincense": "loban olibanum",
  "grapefruit": "grapefruit-zest pink-grapefruit",
  "hyraceum": "african-stone",
  "immortelle": "everlasting-flower helichrysum mediterranean-helichrysum purple-elichrysum wild-immortelle",
  "cherry": "marasca-cherry morello-cherry",
  "iris": "iris-pallida iris-pallida-root iris-rhizome iris-tingitana iris-materials iris-powder",
  "jasmine": "jasmine-sambac jasminum-auriculatum jasminum-grandiflorum",
  "labdanum": "gum-rockrose labdanum-ambrain",
  "lavender": "true-lavender diva-lavender aromatic-french-lavender aspic lavandin",
  "lemon": "primofiore-lemon winter-lemon",
  "lime": "key-lime lime-zest loomi",
  "liquorice": "liquorice-root",
  "mastic": "lentisk",
  "mint": "curly-mint mint-crispa silver-mint",
  "mock-orange": "seringa",
  "musk": "botanical-musks crystalline-musk deer-musk fruity-musks powdery-musk powdery-musks seven-musk tonkin-musk-reconstruction",
  "neroli": "seville-orange-neroli",
  "orange": "orange-peel orange-zest",
  "orris": "orris-butter orris-root",
  "oud": "agarwood buaya-oud",
  "passion-fruit": "maracuja",
  "patchouli": "aged-patchouli earthy-patchouli",
  "peach": "ripe-peach white-peach",
  "pear": "crisp-pear williams-pear",
  "pimento": "jamaican-pepper",
  "rose": "centifolia-rose damascena-rose damask-rose gallic-rose may-rose rosa-centifolia rosa-damascena rose-centifolia rose-damascena rose-de-mai rose-alba damascus-rose",
  "sandalwood": "velvety-sandalwood",
  "timut-pepper": "timur-berry",
  "tobacco": "blond-tobacco",
  "tonka-bean": "roasted-tonka-bean roasted-venezuelan-tonka-bean",
  "vanilla": "vanilla-orchid",
});
/** Rare synthetics and houses' own bases: the ingredient each smells of, then the words that follow its name on hover. */
const SYNTHETICS: Record<string, [slug: string, about: string]> = Object.fromEntries(([
  ["musk", "a synthetic musk", "ambrettolide habanolide helvetolide muscenone"],
  ["ambroxan", "another name for this molecule", "ambrofix ambrox orcanox"],
  ["ambroxan", "a close relative of Ambroxan", "cetalox"],
  ["ambergris", "a synthetic ambergris", "cachalox grisalva"],
  ["amberwood", "a synthetic woody amber", "amber-xtreme ambrocenide georgywood operanide"],
  ["woody-notes", "a woody note", "timberwood"],
  ["patchouli", "a spicy, woody material made from patchouli", "akigalawood"],
  ["patchouli", "a clean, lab-made patchouli", "clearwood"],
  ["sandalwood", "a synthetic sandalwood", "dreamwood"],
  ["jasmine", "a synthetic with an airy jasmine scent", "hedione paradisone"],
  ["marine-notes", "a synthetic that smells of sea air", "calone cascalone"],
  ["rose", "a synthetic rose with a touch of lychee", "petalia"],
  ["rose", "a molecule found in rose", "rose-oxide"],
  ["rose", "a fruity synthetic rose with hints of apple and plum", "pomarose"],
  ["lily-of-the-valley", "a green synthetic lily of the valley", "mahonial"],
  ["tarragon", "a molecule found in tarragon, with a hint of anise", "estragole"],
  ["iris", "a synthetic iris", "iris-aldehyde"],
  ["heliotrope", "a synthetic that smells of heliotrope", "heliotropin"],
  ["saffron", "a synthetic saffron", "safraleine"],
  ["leather", "a synthetic leather", "isobutyl-quinoline isobutylquinoline"],
  ["suede", "a synthetic suede", "suederal"],
  ["vanilla", "a synthetic vanilla", "ethyl-vanillin ultravanil"],
  ["caramel", "a synthetic that smells of candy floss", "ethyl-maltol"],
  ["peach", "a synthetic peach", "peach-lactone"],
  ["floral-notes", "a sweet floral synthetic with a hint of clover", "amyl-salicylate"],
  ["metallic-notes", "a molecule that turns warm and metallic", "sclarene"],
  ["mineral-notes", "a mineral note, like warm stone after rain", "obsidial"],
  ["cooling-notes", "a molecule that feels cold", "arctical physcool"],
  ["cooling-notes", "a cool note", "royal-ice"],
  ["smoke", "a dark, smoky incense note", "fumences"],
  ["milk", "a cold milk jelly note", "galatina"],
  ["animalic-notes", "a retro base of labdanum, civet and ambrein", "chevrone"],
] as [string, string, string][]).flatMap(([slug, about, names]) => names.split(" ").map((n): [string, [string, string]] => [n, [slug, about]])));

const ALIASES: Record<string, string> = { ...SPELLINGS, ...VARIETIES, ...Object.fromEntries(Object.entries(SYNTHETICS).map(([n, [slug]]) => [n, slug])) };

const KNOWN = new Set([
  ...Object.values(art), ...Object.keys(world.notes), ...Object.keys(ALIASES), ...Object.values(ALIASES),
  ..."birch-tar black-cardamom cabreuva chocolate incense kumquat pepper pine pistachio poppy styrax".split(" "),
]);

/** Names that aren't just their slug with a capital. */
const NAMES: Record<string, string> = { "elemi-resin": "Elemi", mate: "Maté", tiare: "Tiaré", "ylang-ylang": "Ylang-ylang" };

/** The ingredient a note slug is: "sumatran-benzoin" is "benzoin". Its own slug when it is one already. */
export function ingredientSlug(slug: string): string {
  let s = ALIASES[slug] ?? slug;
  for (let next = s; next; ) {
    const origin = ORIGINS.find((o) => next.startsWith(`${o}-`)), process = PROCESS.find((p) => next.endsWith(`-${p}`));
    next = origin ? next.slice(origin.length + 1) : process ? next.slice(0, -process.length - 1) : "";
    if (next && KNOWN.has(next)) s = ALIASES[next] ?? next;
  }
  return s;
}

/** An ingredient's plain name; `name` is what the catalogue calls the note with this slug. */
export function ingredientName(slug: string, name: string): string {
  const base = ingredientSlug(slug), words = base.replace(/-/g, " ");
  return NAMES[base] ?? (base === slug ? name : words.charAt(0).toUpperCase() + words.slice(1));
}

/** What a rare synthetic is, in a few words that follow its name, or null for anything else. */
export const syntheticAbout = (slug: string): string | null => SYNTHETICS[slug]?.[1] ?? null;

type Named = { slug: string; name: string };
/** The exact names a source gives an ingredient, when they say more than its plain name. */
export type Variant = Named;

/**
 * A perfume's notes as ingredients, in the same order. Two names for one ingredient in the same tier become one, which
 * keeps both as `variants`.
 */
export function toIngredients<T extends Named & { position?: string }>(notes: T[]): (T & { variants: Variant[] })[] {
  const out = new Map<string, T & { variants: Variant[] }>();
  for (const n of notes) {
    const slug = ingredientSlug(n.slug), name = ingredientName(n.slug, n.name), key = `${n.position ?? ""}/${slug}`;
    const seen = out.get(key) ?? { ...n, slug, name, variants: [] };
    if (n.slug !== slug && !(n.slug in SPELLINGS)) seen.variants.push({ slug: n.slug, name: n.name });
    out.set(key, seen);
  }
  return [...out.values()];
}
