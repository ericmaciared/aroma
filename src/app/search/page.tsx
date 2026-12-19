import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ACCORDS, accordLabel } from "@/design/tokens";
import { Button, Chip, SearchField } from "@/components/ui";
import { PerfumeGrid } from "@/components/catalog";
import { CONCENTRATIONS, getHome, parseSearch, searchHref, searchPerfumes, type SearchQuery } from "@/lib/catalog";
import { AutoSubmit } from "./AutoSubmit";
import styles from "./search.module.css";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <main className="band">
      <div className="wrap">
        <Suspense fallback={<><h1 className={styles.title}>Search</h1><div className={styles.form}><SearchField /></div></>}>
          <Results searchParams={props.searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const SORTS = [["popular", "Most rated"], ["newest", "Newest"], ["name", "A to Z"]] as const;

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const query = parseSearch(await searchParams);
  const [result, { houses }] = await Promise.all([searchPerfumes(query), getHome()]);
  const house = houses.find((h) => h.slug === query.house);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const filtered = !!(query.q || query.accord || query.house || query.concentration);
  const with_ = (change: Partial<SearchQuery>) => searchHref({ ...query, page: 1, ...change });

  return (
    <>
      <h1 className={styles.title}>{house && !query.q && !query.accord ? house.name : query.q ? `“${query.q}”` : "Search"}</h1>

      <form action="/search" className={styles.form} role="search">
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
      </form>

      <nav className={styles.accords} aria-label="Filter by accord">
        {ACCORDS.map((k) => (
          <Chip key={k} accord={k} pressed={query.accord === k} href={with_({ accord: query.accord === k ? undefined : k })}>{accordLabel(k)}</Chip>
        ))}
      </nav>

      <div className={styles.summary}>
        <p className="small mute" aria-live="polite">{result.total.toLocaleString("en")} {result.total === 1 ? "perfume" : "perfumes"}</p>
        {filtered && <Link href="/search" className="small">Clear all</Link>}
      </div>

      {result.items.length ? (
        <PerfumeGrid perfumes={result.items} priority={4} />
      ) : (
        <div className={styles.empty}>
          <h2>Nothing matches yet.</h2>
          <p className="mute">Try fewer filters, or another spelling.</p>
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
