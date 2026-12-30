# Aroma

An editorial, visual perfume directory with social features. Next.js (App Router) on Vercel, with Supabase for the database and accounts.

- **Direction:** what Aroma is for, what comes first and the rules new work follows: [docs/direction.md](docs/direction.md).
- **Design system:** live at `/design` when the app runs. Tokens live in `src/design/tokens.json`; see [Design system](#design-system).
- **Visual prototype:** `design/prototype.html` (an early exploration, superseded by the design system).

## What works now

- **Home** (`/`): search, the most-rated perfumes, accords and houses.
- **Search** (`/search?q=&accord=&house=&concentration=&sort=&page=`): server-rendered from the URL, so every result page is a shareable link and works without JavaScript.
- **Perfume pages** (`/perfume/<slug>`): colour field and bottle, accords, how long it lasts and carries, notes pyramid, perfumers and more from the house. Cards morph into the page.
- **Find similar** (`/perfume/<slug>/similar`): one map from a perfume to close, well-liked ones, on branches that say how they differ. Pointing at one compares the two. The score and the picks are in `src/lib/catalog/similar.ts`, explained in [docs/direction.md](docs/direction.md).
- **House, note and perfumer pages** (`/house/<slug>`, `/note/<slug>`, `/perfumer/<slug>`). Houses and perfumers show their bottles, a few facts, a written description and the perfumers (or houses) around them. Notes have their own layout: the painting on a colour field, a description, where the note sits in the pyramid, the accords of its perfumes, the five notes it's most often paired with (as a share of its perfumes), and its origin, on a world map, and how it's made. The map's land is `public/world.svg`, written by `bun scripts/world-map.ts`. Every page then lists all its perfumes, paged and sortable. Indexes at `/houses`, `/notes` and `/perfumers`.
- **Written copy** for those pages lives in `src/lib/catalog/copy/{houses,notes,perfumers}.json`, by slug: `description` for all three, `founded` and `country` for houses, `origin`, `extraction` and `places` for notes. Each place is `{ name, country, id, at }`: `id` is the country's ISO 3166 numeric code (it tints the country on the origin map) and `at` is `[longitude, latitude]` for its dot. Separate paragraphs with a blank line. Anything missing just isn't shown.
- **Your collection**: a small button at the end of each perfume page adds it. The bottles stand on your shelf (`/account/shelf`), sorted by brand, with a field to find one. Above them, a small section says what the collection smells of and opens to show how many bottles have each accord among their three strongest, and which accords are missing (`src/lib/shelf/analyse.ts`). The account page shows a row of the last ones added. The shelf is the same for one bottle or hundreds; see it at any size, and while loading, at `/design/shelf`.
  - A collection is the `collection_items` rows with the status `have`. The table's other statuses and `likes` aren't used yet. The store is `src/lib/shelf/store.ts`.
  - Profiles and collections are private: each person can read only their own.
  - Signed out, the button leads to sign-in and adds the perfume afterwards.
- Sign up and sign in with email and password, or with Google.
- **Account page** (`/account`): your name, set to fill its side whatever its length, stands on the same ledge as your signature scent, the one perfume that's most you. Its three strongest accords colour the wall behind them. "Edit profile" and the signature picker open under the ledge, and what you change shows on it at once. The wall runs on into the shelf: a line on what your collection smells of, over the last bottles added. The signature is `profiles.signature`, a perfume's slug; until its migration has run, the page leaves it out. The picker searches through `/api/perfumes?q=`.
- **Legal pages** (`/privacy`, `/terms`, `/legal`, and the same under `/es`): drafts for now. The text is in `src/content/legal`, one file per language; `index.ts` there says how to add one. The owner's details and the switch that publishes the pages are in `src/lib/legal.ts`; until `published` is true they carry a draft notice, stay out of search engines, and nothing links to them. The privacy policy describes what the code does, so change it, in every language, along with anything that stores or shares personal data.
- **Usage counts**: perfume views, searches (and whether they found anything) and additions to a collection are counted per day in `usage_daily`, with nothing about who did it. They need the `20261225000000_usage.sql` migration and `SUPABASE_SERVICE_ROLE_KEY`; without them nothing is counted (`src/lib/usage.ts`, `/api/usage`).
- Database schema for the catalogue (houses, perfumers, perfumes, notes pyramid, accords, shops and prices) and the social layer (profiles, follows, likes, collection, reviews), with row level security.

## Set up

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run each file in `supabase/migrations/` in order: `20261216000000_init.sql`, `20261216000001_grants.sql`, then `20261219000000_catalogue_pages.sql`, then `20261219000001_dev_dashboard.sql`, then `20261224000000_signature.sql`, then `20261225000000_usage.sql`, then `20261227000000_private_profiles.sql`, then `20261229000000_notes_estimated.sql`. (Or with the Supabase CLI: `bunx supabase link --project-ref <ref>` then `bunx supabase db push`.) The grants file is required: Supabase no longer exposes new tables to the Data API automatically.
3. In **Authentication > URL Configuration**, set the Site URL to your Vercel URL and add these redirect URLs:
   - `http://localhost:3000/**`
   - `https://<your-vercel-domain>/**`
4. Google sign-in (optional): in **Authentication > Sign In / Providers > Google**, add a client ID and secret from a Google Cloud OAuth client. In Google Cloud, set the authorized redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Copy the project URL and publishable key from **Project Settings > API Keys**.

### 2. Local development

```bash
cp .env.example .env.local   # then fill in the two values
bun install
bun run dev
```

Open http://localhost:3000.

### 3. Vercel

1. Import this repository in Vercel (**Add New > Project**).
2. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or connect the Supabase integration from the Vercel Marketplace, which sets them for you.
3. `vercel.json` runs the server in Dublin (`dub1`), next to the Supabase project in `eu-west-1`. If the database is somewhere else, change it to the [closest Vercel region](https://vercel.com/docs/regions#region-list): every query crosses that distance.
4. Deploy, then add the deployment URL to Supabase's redirect URLs (step 1.3).

## Catalogue

The pages read the catalogue through `src/lib/catalog` (`getHome`, `searchPerfumes`, `getPerfume`, `getRelated`), cached under the `catalog` tag and refreshed hourly in the background. The 500 most rated perfume pages, and the 250 houses, notes and perfumers of each kind with most perfumes, are built with each deploy; the others are built and kept on their first visit. What is read while a visitor waits (search, the grids on house, note and perfumer pages) uses `"use cache: remote"`, which all of Vercel's servers share. Call `revalidateTag("catalog")` after loading new data.

- **Until Supabase has perfumes**, the pages use `src/lib/catalog/fixture.json`: 10 Chanel perfumes from the scrape, stored as the same table rows Supabase holds. Set `CATALOG_SOURCE=fixture` to force it. Rebuild it with `bun scripts/fixture.mjs <scrape.json> <webp-dir>`.
- **Once Supabase has perfumes**, it switches over by itself. Search runs in Postgres through the `search_perfumes` function (trigram matching on names, houses and notes).
- **Loading rules** (the Supabase loader must match them):
  - Slug: `slug("<house> <name> <concentration>")`, as in `scripts/fixture.mjs`, e.g. `chanel-bleu-de-chanel-eau-de-parfum`.
  - Accords: the source's accord words map onto the 14 families with `src/lib/catalog/accord-map.json`, strength by rank (100, 85, 70, 55, 40). A family that repeats keeps its first rank.
  - Notes without tiers use the `general` position. When the tiers are our estimate, `perfumes.notes_estimated` is true: the page says so, and note pages leave them out of "Where it sits".
  - Bottles go in the public `bottles` storage bucket at `<house-slug>/<perfume-slug>.webp`, saved in `perfumes.image_path`.
  - Community scores out of 10 go in `rating`, `rating_votes`, `longevity_score` and `sillage_score`. The site doesn't show or use `rating` for now (see `docs/direction.md`); `rating_votes` only sorts "Best known".
- **Building the catalogue** (`scripts/catalogue/`): brand sites, shops, Osmetheca, Parfumo and Fragrantica are read or imported, matched, compared field by field, cleaned up and written to one file for the loader:
  1. `bun scripts/catalogue/run.mjs <catalogue.json> <out-dir>` reads the brand sites and shops that allow it (`--no-shops` skips the shops), compares them with the export, and writes `<out-dir>/catalogue.json` and `<out-dir>/report.md`. Read the report: it lists where sources disagree and matches it wasn't sure of. It never writes to the database.
  2. `bun scripts/load-catalogue.mjs <out-dir>/catalogue.json <export-dir>` loads it, with the original export's folder for the bottles.
  - **Sources:** `sources.mjs` lists every site and whether it may be read automatically. The reader refuses the closed ones, obeys robots.txt, names itself, and stops at a refusal or bot check. Record a site's written permission there to open it. Fragrantica's terms ban scraping, so its data only comes in as a licensed file (`--import fragrantica=<file.json>`, records shaped like the export's).
  - **Who decides:** the brand for concentration, year and perfumers, then Osmetheca, then Parfumo, shops and Fragrantica. The year is the exception: Osmetheca often gives the original launch, so it only fills an empty one. Brands publish a few key notes, so those confirm a full list, or stand in when we have none. Ratings are never mixed. Each perfume's `evidence` says who agreed and who didn't.
  - **Shops:** `shops.mjs` reads Les Senteurs and Libertine, only the pages that could be a perfume we have. Shops copy from each other, so identical lists count as one source. A shop's list fills a gap; a note is added to a list we already had only when two independent sources name it. When shops alone give a strength and disagree, it stays empty.
  - **Osmetheca:** `reference.mjs` reads every perfume page of this reference site and applies it last. It fills gaps, helps settle the notes, and adds the perfumes we lack. It wins over Parfumo and shops, and the answer it replaced goes in `evidence`. Only facts are taken: its texts and pictures are rights reserved. Its terms ask for a visible credit, so a perfume that uses it has `credit_url` and its page shows "Some details from Osmetheca" with a link. Commercial use needs its written consent.
  - **Scento:** `bun scripts/catalogue/scento.mjs <perfumes.jsonl> <catalogue.json> <out.json>` adds the perfumes we lack from [Scento's open dataset](https://huggingface.co/datasets/scento/perfume-database) (CC BY 4.0) to a catalogue file. Download `perfumes.jsonl` from there. Never read Scento's site or API instead: its terms forbid crawling, and copying the API to rebuild a catalogue. Perfumes we have aren't touched, and likely doubles are listed and left out. Accords are worked out from the notes, by the rules in `estimate.mjs`. The licence asks for a credit, so each page says "Some details from Scento, adapted under CC BY 4.0". The dataset has no pictures, so every new perfume is held back until it gets a photo from its brand's own site (see "Picked pictures").
  - **One list of notes:** `notes.mjs` gives each perfume a pyramid or a plain list, never both, with each material once. When we have a list and Osmetheca a pyramid, the pyramid is the shape, our names are kept when they are more exact ("Siam benzoin"), and what the pyramid lacks goes in the tier where that note usually is across the catalogue. Of two pyramids, the fuller one is used. Families ("Woods") go once there are real notes. What was placed or left out is in `evidence.notes`. A brand page with all three tiers (Jean Paul Gaultier) shapes a list that has none. When nobody gives a pyramid, `estimate` puts each note in the tier it most likely has and marks the perfume `notes_estimated`; a list that would fill only one tier stays a list. To try a rule without reading any site again, run `run.mjs` with `--reuse`.
  - **New houses:** when the export has no perfumes of a house, everything its site sells is added, starting with Penhaligon's. Brands publish a few key notes, so these entries are marked `key_only`, and their accords are worked out from the scent family and those notes. Then `bun scripts/catalogue/bottles.mjs <out-dir>/catalogue.json <export-dir>` downloads their bottles and puts them through `normalize-bottles.py`.
  - **Picked pictures:** `pictures.json` lists the bottles chosen by hand from brands' own sites, with the page, the picture and `flags` for what could be better later ("angled", "covered", or a photo under 1,200px). Put the cut-outs in `<export-dir>/images/webp`, then `bun scripts/catalogue/pictures.mjs <out-dir>/catalogue.json <export-dir>` adds them to the catalogue file.
  - **Pages drawn by scripts:** `browser.mjs` opens them in a browser (Playwright, installed separately) under the same rules as the reader.
  - **Clean-up:** fragrance suppliers are removed from the perfumers, and notes lose trademarks and extraction words ("Vanilla absolute Orpur®" is "Vanilla") when we have the plain note.
  - **Addresses never change:** each perfume keeps its slug, even when its concentration becomes known, so links and collections survive.
  - `bun run test` checks all of this without touching the network.
- **Adding a brand by hand:** open Claude Code in this folder and type `/add-brand Hiram Green`. It checks the brand may be read, finds what it sells now, builds a profile of each perfume to the rules in `.claude/skills/add-brand/guidelines.md`, and writes `catalogue/<brand>/review.html` for you to look at. Nothing reaches the site until you approve and run the load command it prints. Perfumes the site already has are looked at again too, and only their gaps are filled. It uses your Claude Code account, not an API key. `scripts/catalogue/brand.mjs` does the exact parts, such as finding every perfume and working out strengths, seasons and popularity by fixed rules: every fact must quote a page that was read, and ratings and sillage can't be filled in. Needs `bun install`, `.env.local`, and Python with numpy and Pillow; Playwright only for sites drawn by scripts. Later, `/add-brand Hiram Green update` shows only what's new, changed or gone since the last run, which is saved in `scripts/catalogue/brands/`.
- **Bottle sizes:** pages never ask Vercel to resize a picture, because its free plan allows only 5,000 a month. Each bottle has ready-made sizes in the bucket, at `w<width>/<house-slug>/<perfume-slug>.webp`, in the widths of `src/lib/catalog/bottle-sizes.json`. `src/lib/image-loader.ts` points `next/image` at them, and a bottle that lacks one shows its full-size file. The loader makes them for what it loads. For bottles loaded before, or after adding a width, run `bun scripts/bottle-sizes.mjs` (`--dry-run` to only count), which reads the same two settings as the loader, or `.env.local`. Browsers keep a size for a day, so a replaced bottle can take that long to show.
- **Loading the full catalogue:** `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun scripts/load-catalogue.mjs <catalogue.json> <export-dir>` (add `--dry-run` to only count). Only complete perfumes go on the site: `scripts/catalogue/complete.mjs` lists what they need: a picture, notes, accords, and proof they're still sold, which is a page on the brand's own site or a shop listed in `scripts/catalogue/market.json` (sold out counts as sold). A held-back one from an earlier load is taken off, unless someone has it on a shelf, liked or reviewed it, or chose it as their signature. It follows the rules above, uploads only new or changed bottles, remembered in `<export-dir>/.uploaded-bottles.json` (`--all-images` re-uploads every one), skips after-shaves and body or hair products, and is safe to re-run. It fills `source_url` only when a source asks for a credit (`credit_url`), and leaves it empty otherwise. When two perfumes would share a slug, the less-rated one gets its year appended.

## Dev dashboard

`/dev` is a dashboard for whoever builds and loads the site, with tabs:

- **Overview:** what needs attention (Supabase errors, missing setup, open image reports, missing bottles and note images), which catalogue source the pages read and why, row counts, missing data per field, the build and environment, and links to tools.
- **Perfumes:** every perfume that is missing something, filterable by field and searchable.
- **Bottle images:** every bottle in a grid. Missing images are flagged from the data, broken ones as your browser fails to load them, and each tile has a **Report** button (broken, wrong image, poor quality, other, with a comment).
- **Notes:** every note with its gouache painting from `src/lib/catalog/note-art.json` (variants share one, so atlas cedar shows cedar), or its accord colour until it has one, how many perfumes use it, and the same Report button.
- **Reports:** open, fixed and dismissed image reports, each with buttons to mark it fixed, dismiss it or reopen it.
- **Design system:** links to `/design`.

The header has **Refresh catalogue cache** (`updateTag("catalog")`, after a load) and **Overlays on/off**. Overlays are per browser (an `aroma-dev` cookie): a small bar in the corner of every page with the data source, and a panel under each perfume with its slug, image path, accord strengths, note counts, the raw record and a Report button for the bottle.

- **Who gets in:** everyone when running `bun run dev`. On a deployment, only signed-in accounts whose email is in `DEV_EMAILS` (comma separated). Everyone else gets a 404, and the overlays never render for them. The account page links to `/dev` for those accounts.
- **Reports need** the `20261219000001_dev_dashboard.sql` migration and `SUPABASE_SERVICE_ROLE_KEY` in the app's environment (server only; reports are written with the service role and are closed to the public by row level security).

## Design system

One source of truth: `src/design/tokens.json` (colours with light and dark values, the 14 accord families, type scale, spacing, radius, shadows, motion, layout).

- `bun run tokens` turns it into `src/design/tokens.css` (CSS custom properties). `dev` runs it for you; `build` and `lint` fail if the CSS is out of date.
- `src/design/tokens.ts` exposes the same values to TypeScript; `src/design/field.ts` builds a perfume's colour field from its accords (deterministic per perfume).
- `src/design/motion.css`: lift, press, drift, float and reveal, plus the card-to-page morph timing for React `<ViewTransition>`. Only transform and opacity animate; reduced motion turns it off.
- Components in `src/components/ui/` (CSS Modules, tokens only, no raw colours): `Wordmark`, `Button`, `Chip`, `AccordBars`, `ScentField`, `BottleCard`, `SearchField`, `Nav`.
- `/design` shows everything live, and `/design/<slug>` is a sample perfume page that the cards morph into.

Rule of thumb: never write a raw colour, size or duration in a component. Add a token instead.

## Structure

```
src/
  proxy.ts                  refreshes the Supabase session on each request, guards /account
  lib/supabase/             browser, server and proxy clients
  app/login/                sign-in page and server actions (email, Google, sign out)
  app/auth/callback/        OAuth and email-link code exchange
  app/auth/confirm/         token-hash email confirmation (for custom email templates)
  app/account/              account page and profile update
supabase/migrations/        database schema and security policies
src/design/                 tokens (json, generated css, ts), colour field, motion
src/components/ui/          design-system components
src/app/design/             live style page and sample perfume pages
public/bottles/             sample bottle cut-outs for the style page
design/prototype.html       early visual prototype
```

## Next steps

1. Scrape a first set of brands and perfumes, then enrich them with AI.
2. ~~Perfume, house, note and perfumer pages~~ (done).
3. ~~Collection~~ (done), likes, follows and reviews in the UI.
4. Shop prices by country, then referral links.
