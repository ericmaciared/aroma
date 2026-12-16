# Scent atlas

An editorial, visual perfume directory with social features. Next.js (App Router) on Vercel, with Supabase for the database and accounts.

- **Concept and decisions:** see the product concept doc in the project thread.
- **Visual prototype:** `design/prototype.html` (open it in a browser). Six fictional perfumes, each shown as a generative portrait or a mood board.

## What works now

- Sign up and sign in with email and password, or with Google.
- Account page with profile editing (username, display name, bio) and counts for followers, following, collection and reviews.
- Database schema for the catalogue (houses, perfumers, perfumes, notes pyramid, accords, shops and prices) and the social layer (profiles, follows, likes, collection, reviews), with row level security.

## Set up

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run each file in `supabase/migrations/` in order: `20261216000000_init.sql`, then `20261216000001_grants.sql`. (Or with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.) The grants file is required: Supabase no longer exposes new tables to the Data API automatically.
3. In **Authentication > URL Configuration**, set the Site URL to your Vercel URL and add these redirect URLs:
   - `http://localhost:3000/**`
   - `https://<your-vercel-domain>/**`
4. Google sign-in (optional): in **Authentication > Sign In / Providers > Google**, add a client ID and secret from a Google Cloud OAuth client. In Google Cloud, set the authorized redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Copy the project URL and publishable key from **Project Settings > API Keys**.

### 2. Local development

```bash
cp .env.example .env.local   # then fill in the two values
npm install
npm run dev
```

Open http://localhost:3000.

### 3. Vercel

1. Import this repository in Vercel (**Add New > Project**).
2. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or connect the Supabase integration from the Vercel Marketplace, which sets them for you.
3. Deploy, then add the deployment URL to Supabase's redirect URLs (step 1.3).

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
design/prototype.html       visual prototype
```

## Next steps

1. Scrape a first set of brands and perfumes, then enrich them with AI.
2. Perfume, house, note and perfumer pages using the visual language from the prototype.
3. Likes, collection, follows and reviews in the UI.
4. Shop prices by country, then referral links.
