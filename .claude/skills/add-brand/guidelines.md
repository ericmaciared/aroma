# What a good perfume profile is

Fewer and solid. A perfume with a gap is held back, never padded. `scripts/catalogue/profile.mjs` checks what a script can
check; change both together. **The bar below is a draft for Eric to edit.**

## The bar

| Field | Needed to go on the site | Where it may come from |
| --- | --- | --- |
| Still sold | Yes. Sold out counts as sold, unless the brand says it's discontinued | The brand's own page, or a shop's |
| Notes | At least 3, in a top, heart and base | A source; the tiers may be our labelled estimate |
| Accords | 2 to 5, each supported by notes in the pyramid | Worked out from the notes; the script sets their strength |
| Picture | Yes, at least 750px high (1,200px or more is better) | The brand's own page |
| Strength, year, perfumer, who it's for | No. Left empty when nobody states it | A source, never a guess |
| Gender lean, seasons, occasion, popularity | Yes, as our estimates | Fixed rules in `scripts/catalogue/estimate.mjs` |
| Rating, how much people like it, sillage, longevity | Always empty | Only our members' votes |

The site has no place for gender lean yet. It stays in the brand's file and on the review page. Season, occasion, popularity and price show on
the perfume page. The first two follow from the accords, the others from `src/lib/catalog/house-facts.json`: **add a new brand there too**, or its pages show no popularity or price.

## Sources

- **In order of trust:** the brand's own page, then a shop marked open in `sources.mjs`. When they
  disagree, take the first and put the difference in `doubts`.
- **Mark a site `open`** when neither robots.txt nor its terms say anything against automated reading, and **`personal`** when
  its terms limit copies to personal or non-commercial use. The site is private and non-commercial, so both may be read.
- **Mark it `closed`** when its terms or robots.txt ban robots, scraping, data mining, automated access or AI tools, or when it
  answers with a refusal or a bot check. If you can't find or read its terms, ask the person before reading on.
- **Never take a profile's facts from Parfumo or Fragrantica.** Don't fill a gap from memory or from search snippets either. For a card (below), a few Parfumo
  reviews may be read and linked as a reference, as Eric decided on 1 January 2027: no collecting, and no copied text, ratings or votes. Never open Fragrantica.
- **Collected by hand.** When the person who asked sends a file they collected themselves and says to use it, its facts count. Write `"by_hand": true` and the
  file's words in `said`, without a `url`. Put the product's address in `sold.page`, and mark a picture they saved `"by_hand": true` too. The brand's own page still wins, and ratings and votes still stay out.
- **Facts only.** Don't copy descriptions. Buyers' reviews on a page are not a source, even for a note.
- **Never use Osmetheca.** Its terms want a credit on every page that uses it, and the site names no sources.

## What counts

Eau de parfum, eau de toilette, cologne, extrait and parfum. Not body or hair mists, oils, lotions, home fragrance, sets, samples,
refills or limited bottles of the same scent. One profile for each name and strength; sizes are the same perfume.

## Notes

- Names are plain English, singular where natural, first letter capital: "Grapefruit", not "Pamplemousse"; "Orange blossom",
  not "orange flower". Use the spelling already in `src/lib/catalog/note-art.json` when there is one.
- One material, one note, once: split "Rose and jasmine", and join "Vetiver" with "Vetiver absolute".
- Keep the origin in the name when the source gives it: "Sumatran benzoin". The site shows "Benzoin" and the full name on hover
  (`src/lib/catalog/ingredients.ts`). Add a new origin word there if it is missing.
- Keep a synthetic's own name too: "Habanolide", not "Musk". The site does the grouping. If `ingredients.ts`
  doesn't know it, look up a published description of its smell and add it there.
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

The same facts always give the same answer. No AI is asked, and a change to a rule goes in `estimate.mjs` (popularity: `src/lib/catalog/popularity.mjs`; season and occasion: `src/lib/catalog/wear.mjs`) and here.

- **Gender lean:** what the brand says. If it says nothing, two thirds of the accords' strength must point one way; otherwise unisex.
- **Seasons:** every accord gives points to the seasons it suits, times its strength. The best season wins, and a second one with at least 65% of its points joins it.
  When even the last season has 65%, it suits all year.
- **Occasion:** fresh accords (citrus, aquatic, green, aromatic) count as light, amber, smoky, sweet and spicy ones as rich, flowers, fruit, musk and powder as half
  light, and wood as neither. Weighed by strength, light perfumes are for work and daytime, rich ones for evenings out, the rest for day or evening. An extrait counts as a little richer.
  Never from the season and occasion votes on perfume sites.
- **Popularity:** how widely worn a perfume is among all perfumes in the world, not within its brand. It's for finding rare or
  mainstream scents, and says nothing about how good one is. Five levels:

  | Level | Score | What puts a perfume there |
  |---|---|---|
  | Everywhere | 80 to 100 | A published best-seller list for the world names it: Sauvage, Le Male |
  | Mainstream | 60 to 79 | Such a list for a region or country names it, or it's another version of an "everywhere" perfume |
  | Well known | 40 to 59 | A big house (size 4 or 5), but on no list |
  | Uncommon | 20 to 39 | A middle-sized house (size 3) |
  | Rare | 0 to 19 | A small house (size 1 or 2) |

  House size goes by its own shops (1, 30, 200, 1,000) or the countries it sells in (10, 25, 60, 100), whichever says more. When we know how many places sell it
  (50, 300, 1,000, 10,000), that replaces the countries, because a small house can be in many countries with a few shops in each. When no figure is
  published, a person can set the size by hand and say why. A perfume the brand
  sells only in a few places goes down one level. With no list and no house size, popularity is "not known", never a guess. Inside a level: +5 when the brand calls it a bestseller, +2 when the scent comes as 3 or more
  other products, +2 after ten years, -5 in its first year. These never change the level.
- **Best-seller lists** are in `scripts/catalogue/best-sellers.json`, with the source's own words. Add one only from sales figures or
  a company's results. Not from blogs, social posts, a shop's advertising, or votes on perfume sites, which show what collectors like.

- **Price:** the figures in `house-facts.json` are one per house, for 100 ml. The site shows the price on the perfume's card instead, so they only help check it.

## Cards

A perfume shows on the site only once it has a card in `src/lib/catalog/copy/perfumes/<house>.json`. What a card needs and its tone are in
`docs/direction.md`, its shape in `src/lib/catalog/cards.ts`. Run `bun test scripts/cards.test.mjs` after writing one.

- **Read people who wore it:** two or more, a critic among them, on sites whose terms and robots.txt allow it. Link each one. Sum up in your own words, and never
  say we smelled it. Count critics and owners honestly: with fewer, write a short page.
- **Nothing is guessed.** How long it lasts and how loud it is are `null` when nobody says, or when they don't agree. Say that in the day's note.
- **Season, time and lean:** what reviewers say first, then the rules above.
- **Price:** one real bottle, tax included, from the brand or a shop, with the year. Shops often show a price before tax to visitors from abroad, so check two.
- **Similar perfumes:** the closest first, each with how it differs. Name hidden ones too: they show once they have a card. Three must be on the site already.
- **Its own section:** something true of this perfume only. Don't reuse a line from another card.

## Pictures

The bottle alone, front on, upright, whole, sharp, the right perfume and strength, with a plain or clear background so it cuts out
cleanly. No box, hand, props or text. If the terms reserve pictures, add that to `doubts`, so the person decides.
