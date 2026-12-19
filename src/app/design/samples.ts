import type { FieldInput } from "@/design/field";

/** Sample perfumes for the style page. Accords are rough placeholders until real data arrives. */
export type Sample = FieldInput & { slug: string; name: string; house: string; image: string; year: number };

const s = (slug: string, name: string, house: string, year: number, acc: [FieldInput["accords"][number]["key"], number][], top?: Sample["top"], base?: Sample["base"]): Sample => ({
  slug, name, house, year, seed: slug, top, base, image: `/bottles/${slug}.webp`,
  accords: acc.map(([key, strength]) => ({ key, strength })),
});

export const SAMPLES: Sample[] = [
  s("01-jpg-le-beau-le-parfum", "Le Beau Le Parfum", "Jean Paul Gaultier", 2022, [["amber", 84], ["woody", 70], ["fruity", 52]], "fruity", "amber"),
  s("02-ex-nihilo-blue-talisman", "Blue Talisman", "Ex Nihilo", 2022, [["fruity", 80], ["citrus", 68], ["musky", 55]], "citrus", "musky"),
  s("03-artisan-ode-a-loudh", "Ode à l’Oudh", "L’Artisan Parfumeur", 2019, [["woody", 86], ["rose", 64], ["spicy", 58]], "spicy", "woody"),
  s("04-lv-imagination", "Imagination", "Louis Vuitton", 2021, [["citrus", 82], ["aromatic", 66], ["amber", 50]], "citrus", "amber"),
  s("05-margiela-by-the-fireplace", "By the Fireplace", "Maison Margiela", 2015, [["gourmand", 80], ["smoky", 72], ["woody", 60]], "spicy", "smoky"),
  s("06-dannam-white-rice", "White Rice", "d’Annam", 2021, [["powdery", 78], ["musky", 70], ["white", 55]], "white", "musky"),
  s("07-kenzo-homme-intense", "Homme Intense", "Kenzo", 2022, [["aquatic", 80], ["woody", 68], ["aromatic", 56]], "aquatic", "woody"),
];

export const sample = (slug: string) => SAMPLES.find((x) => x.slug === slug);
