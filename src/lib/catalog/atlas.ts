import type { AccordKey } from "@/design/tokens";
import { noteArt } from "./note-art";

/*
 * The chapters of the notes atlas on /notes: a short tour of where perfume comes from, each turning the
 * globe to its region and lighting its notes. The last, the lab, has no place: its notes are made.
 */

export type AtlasNote = { slug: string; name: string; art: string | null; accord: AccordKey };
export type AtlasChapter = {
  id: string;
  kicker: string;
  title: string;
  text: string;
  /** Where the globe turns, and how close it comes. */
  at: [number, number];
  zoom: number;
  /** The notes it lights, by slug; for the lab, notes with no place at all. */
  notes: AtlasNote[];
  lab?: boolean;
};

type Draft = Omit<AtlasChapter, "notes"> & { notes: [string, string, AccordKey][] };

const CHAPTERS: Draft[] = [
  {
    id: "citrus", kicker: "Calabria, Sicily, Cap Bon", title: "The citrus coast",
    text: "Almost every perfume opens on this sea. A thin strip of Calabrian coast grows nearly all the world's bergamot, pressed from the peel each winter. Sicily gives lemon and mandarin, and across the water Cap Bon picks bitter orange blossom for neroli every April.",
    at: [12.5, 37.8], zoom: 3.4,
    notes: [["bergamot", "Bergamot", "citrus"], ["lemon", "Lemon", "citrus"], ["mandarin-orange", "Mandarin orange", "citrus"], ["neroli", "Neroli", "citrus"], ["orange-blossom", "Orange blossom", "white"], ["bitter-orange", "Bitter orange", "citrus"], ["citron", "Citron", "citrus"]],
  },
  {
    id: "grasse", kicker: "Provence", title: "The flower fields of Grasse",
    text: "Grasse turned from tanning leather to flowers in the 1600s and never looked back. May rose is picked for three weeks at dawn, jasmine from August, by hand, one flower at a time. Above the town, the plateaus of Valensole turn purple with lavender and clary sage in July.",
    at: [5.8, 43.6], zoom: 4.6,
    notes: [["jasmine", "Jasmine", "white"], ["rose", "Rose", "rose"], ["tuberose", "Tuberose", "white"], ["mimosa", "Mimosa", "powdery"], ["violet-leaf", "Violet leaf", "green"], ["lavender", "Lavender", "aromatic"], ["clary-sage", "Clary sage", "aromatic"], ["narcissus", "Narcissus", "green"]],
  },
  {
    id: "rose", kicker: "Bulgaria, Turkey, Morocco", title: "The rose road",
    text: "The Damask rose came west along the trade routes, and settled in valleys that still live by it. In Kazanlak and Isparta the harvest lasts a few weeks of May and June; it takes around four tonnes of petals to make a kilo of oil. The same Balkan hills give lavender, tobacco and the oakmoss of every chypre.",
    at: [22, 40], zoom: 2.6,
    notes: [["rose", "Rose", "rose"], ["oakmoss", "Oakmoss", "green"], ["tobacco", "Tobacco", "smoky"], ["coriander", "Coriander", "spicy"], ["iris", "Iris", "powdery"], ["immortelle", "Immortelle", "aromatic"]],
  },
  {
    id: "incense", kicker: "Oman, Somalia, Ethiopia", title: "The incense road",
    text: "For three thousand years, resin tapped from small, stubborn trees in Dhofar and the Horn of Africa was worth its weight in gold. Frankincense and myrrh still come from the same dry hills, cut from the bark and left to harden in the sun.",
    at: [47, 13], zoom: 3.2,
    notes: [["frankincense", "Frankincense", "smoky"], ["myrrh", "Myrrh", "amber"], ["opoponax", "Opoponax", "amber"]],
  },
  {
    id: "indian-ocean", kicker: "Madagascar, Réunion, the Comoros", title: "The vanilla islands",
    text: "Vanilla came from Mexico, but the islands of the Indian Ocean made it theirs. Every flower on the vine is pollinated by hand, a trick found on Réunion in 1841. Nearby, ylang-ylang is distilled in the Comoros, and vetiver roots are dug on Réunion and Java.",
    at: [50, -16], zoom: 3.3,
    notes: [["vanilla", "Vanilla", "gourmand"], ["ylang-ylang", "Ylang-ylang", "white"], ["vetiver", "Vetiver", "woody"], ["clove", "Clove", "spicy"], ["geranium", "Geranium", "rose"], ["black-pepper", "Black pepper", "spicy"]],
  },
  {
    id: "asia", kicker: "India to Indonesia", title: "Woods, resins and spice",
    text: "The deep end of perfume grows here. Sandalwood from Mysore, patchouli leaves dried in Sulawesi, oud formed in the heart of infected agarwood trees, benzoin tapped in the hills of Laos, and the cardamom and pepper of the Kerala coast.",
    at: [100, 12], zoom: 1.9,
    notes: [["sandalwood", "Sandalwood", "woody"], ["patchouli", "Patchouli", "woody"], ["oud", "Oud", "woody"], ["benzoin", "Benzoin", "amber"], ["cardamom", "Cardamom", "spicy"], ["jasmine", "Jasmine", "white"], ["cinnamon", "Cinnamon", "spicy"], ["osmanthus", "Osmanthus", "fruity"]],
  },
  {
    id: "americas", kicker: "Haiti to Paraguay", title: "The New World",
    text: "Tonka beans fall from tall trees along the Orinoco, and the bark of a Salvadoran tree weeps Peru balsam. Haiti distils much of the world's vetiver, Paraguay the petitgrain of bitter orange leaves, and Mexico still grows the vanilla it first gave away.",
    at: [-70, 0], zoom: 1.8,
    notes: [["tonka-bean", "Tonka bean", "gourmand"], ["vetiver", "Vetiver", "woody"], ["petitgrain", "Petitgrain", "citrus"], ["pink-pepper", "Pink pepper", "spicy"], ["peru-balsam", "Peru balsam", "amber"], ["vanilla", "Vanilla", "gourmand"], ["lime", "Lime", "citrus"]],
  },
  {
    id: "lab", kicker: "No country", title: "The lab",
    text: "Some of perfume's best-loved notes grow nowhere. Clean musks, the aldehydes of No. 5, ambroxan, lily of the valley and violet are made by chemists, because the flower gives nothing up or the animal no longer should. Most perfumes are half field, half lab.",
    at: [20, 20], zoom: 0.7, lab: true,
    notes: [["musk", "Musk", "musky"], ["white-musk", "White musk", "musky"], ["aldehydes", "Aldehydes", "musky"], ["ambroxan", "Ambroxan", "amber"], ["amber", "Amber", "amber"], ["lily-of-the-valley", "Lily of the valley", "white"], ["violet", "Violet", "powdery"], ["leather", "Leather", "smoky"]],
  },
];

export function atlasChapters(): AtlasChapter[] {
  return CHAPTERS.map((c) => ({ ...c, notes: c.notes.map(([slug, name, accord]) => ({ slug, name, accord, art: noteArt(slug) })) }));
}
