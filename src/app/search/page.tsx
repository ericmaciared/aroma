import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ACCORDS, accordLabel } from "@/design/tokens";
import { Button, Chip, SearchField } from "@/components/ui";
import { PerfumeGrid, PerfumeGridSkeleton } from "@/components/catalog";
import { CountUsage } from "@/components/site";
import { CONCENTRATIONS, getHome, parseSearch, searchHref, searchPerfumes, type SearchQuery } from "@/lib/catalog";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { AutoSubmit } from "./AutoSubmit";
import { SearchBusy } from "./SearchBusy";
import { SearchHead, SearchHeadGhost } from "./SearchHead";
import styles from "./search.module.css";

export const metadata: Metadata = { title: "Search", description: "Search perfumes by name, house or note, and filter by accord and concentration." };

export default async function SearchPage(props: PageProps<"/search">) {
  // Cached, so it is part of the page's shell: the loading state can name the house straight away.
  const { houses } = await getHome();
  return (
    <PageTransition>
      <main className="band">
        <div className="wrap">
          <Suspense fallback={<SearchSkeleton houses={houses} />}>
            <Results searchParams={props.searchParams} />
          </Suspense>
        </div>
      </main>
    </PageTransition>
  );
}

const SORTS = [["popular", "Best known"], ["newest", "Newest"], ["name", "A to Z"]] as const;

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const query = parseSearch(await searchParams);
  const { houses } = await getHome();
  const house = houses.find((h) => h.slug === query.house);
  const filtered = !!(query.q || query.accord || query.house || query.concentration);
  const with_ = (change: Partial<SearchQuery>) => searchHref({ ...query, page: 1, ...change });

  return (
    <SearchBusy>
      <h1 className={styles.title}>{house && !query.q && !query.accord ? house.name : query.q ? `“${query.q}”` : "Search"}</h1>

      <Form key={`form:${searchHref(query)}`} action="/search" className={styles.form} role="search">
        <SearchField defaultValue={query.q} />
        {query.accord && <input type="hidden" name="accord" value={query.accord} />}
        <div className={styles.filters}>
          <label className={styles.select}>
            <span className="label mute">House</span>
            <select name="house" defaultValue={query.house ?? ""}>
              <option value="">All houses</option>
              {houses.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}
            </select>
          </label>
          <label className={styles.select}>
            <span className="label mute">Concentration</span>
            <select name="concentration" defaultValue={query.concentration ?? ""}>
              <option value="">Any</option>
              {CONCENTRATIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className={styles.select}>
            <span className="label mute">Sort</span>
            <select name="sort" defaultValue={query.sort}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <noscript><Button type="submit" size="sm">Apply</Button></noscript>
        </div>
        <AutoSubmit />
      </Form>

      <nav className={styles.accords} aria-label="Filter by accord">
        {ACCORDS.map((k) => (
          <Chip key={k} accord={k} pressed={query.accord === k} href={with_({ accord: query.accord === k ? undefined : k })}>{accordLabel(k)}</Chip>
        ))}
      </nav>

      <Suspense key={`grid:${searchHref(query)}`} fallback={<SkeletonOut><div><div className={styles.summary}><p className="small mute">Searching…</p></div><PerfumeGridSkeleton /></div></SkeletonOut>}>
        <ContentIn><div><Grid query={query} filtered={filtered} /></div></ContentIn>
      </Suspense>
    </SearchBusy>
  );
}

async function Grid({ query, filtered }: { query: SearchQuery; filtered: boolean }) {
  const result = await searchPerfumes(query);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  return (
    <>
      {/* Only the search itself: turning pages or changing filters isn't searching again. */}
      {query.q && result.page === 1 && !query.accord && !query.house && !query.concentration && (
        <CountUsage event={result.total ? "search" : "search_empty"} subject={query.q} />
      )}
      <div className={styles.summary}>
        <p className="small mute" aria-live="polite">
          <span className={styles.count}>{result.total.toLocaleString("en")} {result.total === 1 ? "perfume" : "perfumes"}</span>
          <span className={styles.searching}>Searching…</span>
        </p>
        {filtered && <Link href="/search" className="small">Clear all</Link>}
      </div>

      {result.items.length ? (
        <div className={styles.results}><PerfumeGrid perfumes={result.items} priority={4} /></div>
      ) : (
        <div className={`${styles.empty} ${styles.results}`}>
          <h2>Nothing matches yet.</h2>
          <p className="mute">Try fewer filters, or another spelling. We add perfumes as we research them, so it may not be here yet.</p>
          <div className="row"><Button href="/search" variant="ghost">Clear search</Button></div>
        </div>
      )}

      {pages > 1 && (
        <nav className={styles.pages} aria-label="Pages">
          {result.page > 1 ? <Button variant="ghost" size="sm" href={searchHref({ ...query, page: result.page - 1 })}>Previous</Button> : <span />}
          <span className="small mute">Page {result.page} of {pages}</span>
          {result.page < pages ? <Button variant="ghost" size="sm" href={searchHref({ ...query, page: result.page + 1 })}>Next</Button> : <span />}
        </nav>
      )}
    </>
  );
}

function SearchSkeleton({ houses }: { houses: { slug: string; name: string }[] }) {
  return (
    <div data-page-loading>
      <Suspense fallback={<SearchHeadGhost />}><SearchHead houses={houses.map(({ slug, name }) => ({ slug, name }))} /></Suspense>
      <div className={styles.accords}>{Array.from({ length: 8 }, (_, i) => <i key={i} className={`${styles.ghostChip} pulse`} />)}</div>
      <div className={styles.summary}><p className="small mute">Searching…</p></div>
      <PerfumeGridSkeleton />
    </div>
  );
}
