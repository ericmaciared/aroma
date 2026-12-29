# What a good perfume profile is

Fewer and solid. A perfume with a gap is held back, never padded. `scripts/catalogue/profile.mjs` checks what a script can
check; change both together. **The bar below is a draft for Eric to edit.**

## The bar

| Field | Needed to go on the site | Where it may come from |
| --- | --- | --- |
| Still sold | Yes. Sold out counts as sold, unless the brand says it's discontinued | The brand's own page, or a shop's |
| Notes | At least 3, in a top, heart and base | A source; the tiers may be our labelled estimate |
| Accords | 2 to 5, each supported by notes in the pyramid | Worked out from the notes; the script sets their strength |
| Picture | Yes, at least 800px high (1,200px or more is better) | The brand's own page |
| Strength, year, perfumer, who it's for | No. Left empty when nobody states it | A source, never a guess |
| Gender lean, seasons, popularity | Yes, labelled as our estimates | Fixed rules in `scripts/catalogue/estimate.mjs` |
| Rating, how much people like it, sillage, longevity | Always empty | Only our members' votes |

The site has no place for gender lean, seasons and popularity yet. They stay in the brand's file and on the review page.

## Sources

- **In order of trust:** the brand's own page, then Osmetheca, then a shop marked open in `sources.mjs`. When they
  disagree, take the first and put the difference in `doubts`.
- **Mark a site `open`** when neither robots.txt nor its terms say anything against automated reading, and **`personal`** when
  its terms limit copies to personal or non-commercial use. The site is private and non-commercial, so both may be read.
- **Mark it `closed`** when its terms or robots.txt ban robots, scraping, data mining, automated access or AI tools, or when it
  answers with a refusal or a bot check. If you can't find or read its terms, ask the person before reading on.
- **Never use Parfumo or Fragrantica:** both ban automated use. Don't fill a gap from memory or from search snippets either.
- **Facts only.** Don't copy descriptions. Buyers' reviews on a page are not a source, even for a note.
- Using any fact from Osmetheca adds its credit and link to the perfume's page, which its terms ask for.

## What counts

Eau de parfum, eau de toilette, cologne, extrait and parfum. Not body or hair mists, oils, lotions, home fragrance, sets, samples,
refills or limited bottles of the same scent. One profile for each name and strength; sizes are the same perfume.

## Notes

- Names are plain English, singular where natural, first letter capital: "Grapefruit", not "Pamplemousse"; "Orange blossom",
  not "orange flower". Use the spelling already in `src/lib/catalog/note-art.json` when there is one.
- One material, one note, once: split "Rose and jasmine", and join "Vetiver" with "Vetiver absolute".
- Drop marketing words ("Pure elegance", "Mystery"). Drop families ("Resins", "Spices") once there are three real notes, unless
  dropping one would leave a tier empty.
- Take the notes the brand lists. The long ingredients list (linalool, limonene) is for allergies, not notes.
- `"pyramid": "stated"` when the source places every note, in a list or in clear words such as "opens with" and "a base of".
  Otherwise place the rest yourself and write `"estimated"`: citrus, herbs and light greens on top; flowers, fruit and spices in
  the heart; woods, resins, musks, vanilla, leather and moss in the base. The site then says it's our estimate.

## Accords

- Use only the 14 families: musky, aquatic, green, citrus, gourmand, woody, white_floral, aromatic, fruity, smoky_leather, amber,
  powdery, rose, spicy.
- **Strength, by rule:** a top note gives its family 1 point, a heart note 1.3 and a base note 1.5; a second note in the same family counts
  half. The family the brand names first counts double. Any other it names, and one in the perfume's own name, counts half as much
  again. The strongest is 100 and the rest follow: 75 and up is strong, 45 and up medium, below that light. It's an estimate, not a measured share.
- Name the notes behind each accord. One light top note is rarely an accord. A family with two or more notes should be there.

## Estimates

The same facts always give the same answer. No AI is asked, and a change to a rule goes in `estimate.mjs` and here.

- **Gender lean:** what the brand says. If it says nothing, two thirds of the accords' strength must point one way; otherwise unisex.
- **Seasons:** every accord gives points to the seasons it suits, times its strength. The best season wins, and a second one with at least 65% of its points joins it.
- **Popularity, 0 to 100:** the house comes first, 10 points for each of 5 sizes. Size goes by its own shops (1, 30, 200, 1,000) or the
  countries it sells in (5, 15, 50, 100), whichever says more. Then: +20 when the brand calls it a bestseller, +10 when it's in 5 or more
  of the countries read, +10 when the scent also comes as 3 or more other products, +10 after ten years, -10 in its first year.
  70 is very popular, 45 popular, 25 known to enthusiasts, less is little known. It's about how known it is, not how good.

## Pictures

The bottle alone, front on, upright, whole, sharp, the right perfume and strength, with a plain or clear background so it cuts out
cleanly. No box, hand, props or text. If the terms reserve pictures, add that to `doubts`, so the person decides.
