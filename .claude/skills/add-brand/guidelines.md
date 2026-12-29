# What a good perfume profile is

Fewer and solid. A perfume with a gap is held back, never padded. `scripts/catalogue/profile.mjs` checks what a script can
check; change both together. **The bar below is a draft for Eric to edit.**

## The bar

| Field | Needed to go on the site | Where it may come from |
| --- | --- | --- |
| Still sold | Yes. Sold out counts as sold, unless the brand says it's discontinued | The brand's own page, or a shop's |
| Notes | At least 3, in a top, heart and base | A source; the tiers may be our labelled estimate |
| Accords | 2 to 5, each supported by notes in the pyramid | Worked out from the notes |
| Picture | Yes, at least 800px high (1,200px or more is better) | The brand's own page |
| Strength, year, perfumer, who it's for | No. Left empty when nobody states it | A source, never a guess |
| Gender lean, seasons, how well known | Yes, labelled as AI estimates | AI |
| Rating, how much people like it, sillage, longevity | Always empty | Only our members' votes |

The site has no place for gender lean, seasons and fame yet. They stay in the brand's file and on the review page.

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
- Strongest first: the first is what the perfume mostly smells of. The brand's own summary ("a smoky leather") decides the first
  one. After that, more notes and deeper tiers weigh more: a base note counts more than a top note.
- The order is all we store. The site turns it into bars of 100, 85, 70, 55 and 40, so a bar shows rank, not a measured share.
- Name the notes behind each accord. One light top note is rarely an accord. A family with two or more notes should be there.

## Estimates

- **Gender lean:** women, men or unisex, from how perfumes like it are usually sold. Unsure is unisex.
- **Seasons:** one or two. Fresh, citrus and green lean warm; amber, leather, gourmand and spice lean cold.
- **How well known:** iconic, well_known, niche or not_sure. It's fame, not quality. A trial on 60 perfumes gave a steady
  answer for 47, so "not sure" is normal, especially for new versions of an old name.

## Pictures

The bottle alone, front on, upright, whole, sharp, the right perfume and strength, with a plain or clear background so it cuts out
cleanly. No box, hand, props or text. If the terms reserve pictures, add that to `doubts`, so the person decides.
