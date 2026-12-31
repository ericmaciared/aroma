import { expect, test } from "bun:test";
import { ingredientName, ingredientSlug, toIngredients } from "../../src/lib/catalog/ingredients.ts";
import { placeOf } from "../../src/lib/catalog/world.ts";
import { slug } from "./slugs.mjs";

const named = (name) => ingredientName(slug(name), name);

test("an origin, an extraction or a variety is the same ingredient", () => {
  expect(["Sumatran benzoin", "Siam benzoin", "Turkish damask rose", "Grasse centifolia rose", "Provençal mimosa absolute", "New Caledonian sandalwood", "Paraguayan maté", "Finnish birch tar"].map(named))
    .toEqual(["Benzoin", "Benzoin", "Rose", "Rose", "Mimosa", "Sandalwood", "Maté", "Birch tar"]);
});

test("synthetics and scents that differ keep their names", () => {
  const same = ["Ambroxan", "Habanolide", "Cashmeran", "White musk", "Pink pepper", "Violet leaf", "Indian cress", "Russian leather", "Bourbon", "Bulgarian rose honey", "Orange blossom"];
  expect(same.map(named)).toEqual(same);
});

test("an ingredient's own slug never moves again", () => {
  for (const s of ["sumatran-benzoin", "moroccan-orris-butter", "philippine-elemi", "sicilian-mandarin", "french-iris-pallida", "nagarmotha"]) expect(ingredientSlug(ingredientSlug(s))).toBe(ingredientSlug(s));
});

test("two names for one ingredient join within a tier and keep both names", () => {
  const n = (name, position) => ({ slug: slug(name), name, position });
  const list = toIngredients([n("Calabrian bergamot", "top"), n("Bergamot", "top"), n("Cedarwood", "top"), n("Sicilian bergamot", "top"), n("Italian bergamot", "base")]);
  expect(list.map((x) => [x.name, x.position, x.variants.map((v) => v.name)])).toEqual([["Bergamot", "top", ["Calabrian bergamot", "Sicilian bergamot"]], ["Cedar", "top", []], ["Bergamot", "base", ["Italian bergamot"]]]);
});

test("the exact name still says where it comes from", () => {
  expect(placeOf("sumatran-benzoin")).toBe("Sumatra, Indonesia");
  expect(placeOf("benzoin")).toBe(null);
});
