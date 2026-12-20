import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { accordLabel } from "@/design/tokens";
import { AccordBars, BottleImage, Button, Chip, ScentField } from "@/components/ui";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { entityHref, getEntity, getEntityPerfumes, parseSearch, type Entity, type EntityKind, type Sort } from "@/lib/catalog";
import { PerfumeGrid, PerfumeGridSkeleton } from "./PerfumeGrid";
import styles from "./Entity.module.css";

/*
 * The page of a house, note or perfumer: a portrait drawn from its perfumes (accords, notes, the
 * houses and people around it), then every perfume, paged, with a sort. /house, /note and /perfumer
 * each export `entityPage(kind)`.
 */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const KIND_LABEL: Record<EntityKind, string> = { house: "House", note: "Note", perfumer: "Perfumer" };
const SORTS: [Sort, string][] = [["popular", "Most rated"], ["newest", "Newest"], ["name", "A to Z"]];

export function entityPage(kind: EntityKind) {
  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const e = await getEntity(kind, (await params).slug);
    if (!e) return { title: "Not found" };
    const title = kind === "note" ? `${e.name} in perfume` : kind === "perfumer" ? `${e.name}, perfumer` : `${e.name} perfumes`;
    const description = lead(e);
    const url = entityHref(kind, e.slug);
    return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
  }

  function Page({ params, searchParams }: Props) {
    return (
      <PageTransition>
        <Suspense fallback={<SkeletonOut><HeadSkeleton kind={kind} /></SkeletonOut>}>
          <ContentIn><div><Head kind={kind} params={params} searchParams={searchParams} /></div></ContentIn>
        </Suspense>
      </PageTransition>
    );
  }

  return { generateMetadata, Page };
}

/** One line about the entity, from its numbers. Also the page's meta description. */
function lead(e: Entity) {
  const n = `${e.total.toLocaleString("en")} ${e.total === 1 ? "perfume" : "perfumes"}`;
  const span = e.years ? (e.years[0] === e.years[1] ? ` from ${e.years[0]}` : `, ${e.years[0]} to ${e.years[1]}`) : "";
  const [a, b, c] = e.accords.map((x) => accordLabel(x.key).toLowerCase());
  const mostly = a ? ` Mostly ${[a, b, c].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1")}.` : "";
  if (e.kind === "note") {
    const tiers = e.tiers ? (Object.entries(e.tiers) as [string, number][]).filter(([t]) => t !== "general").sort((x, y) => y[1] - x[1]) : [];
    const tier = tiers[0]?.[1] ? `, most often as a ${tiers[0][0]} note` : "";
    return `${e.name} appears in ${n}${tier}.${a ? ` Its perfumes lean ${[a, b].filter(Boolean).join(" and ")}.` : ""}`;
  }
  if (e.kind === "perfumer") {
    const houses = e.houses.length ? ` for ${e.houses.length} ${e.houses.length === 1 ? "house" : "houses"}` : "";
    return `${n}${houses}${span}.${mostly}`;
  }
  return `${n}${span}.${mostly}`;
}

async function Head({ kind, params, searchParams }: { kind: EntityKind } & Props) {
  const e = await getEntity(kind, (await params).slug);
  if (!e) notFound();
  const noteList = kind === "note" ? "Often paired with" : "Signature notes";

  return (
    <>
      <main className={styles.page}>
        <ScentField accords={e.accords} seed={e.slug} drift className={styles.field}>
          <Showcase entity={e} />
        </ScentField>

        <div className={`${styles.info} reveal`}>
          <p className="label mute"><Link href={`/${kind}s`}>{KIND_LABEL[kind]}s</Link></p>
          <h1>{e.name}</h1>
          <p className={styles.lead}>{lead(e)}</p>

          {e.accords.length > 0 && (
            <section className={styles.section} aria-label="Accords">
              <div className="row" style={{ marginBlock: 0 }}>
                {kind === "note" && e.family && <Chip accord={e.family}>{accordLabel(e.family)} family</Chip>}
                {e.accords.slice(0, 3).map((a) => <Chip key={a.key} accord={a.key} href={`/search?accord=${a.key}`}>{accordLabel(a.key)}</Chip>)}
              </div>
              <AccordBars accords={e.accords} />
            </section>
          )}

          {e.tiers && <Tiers tiers={e.tiers} />}

          {e.notes.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.h}>{noteList}</h2>
              <div className={styles.chips}>
                {e.notes.map((n) => <Chip key={n.slug} accord={n.family ?? undefined} art={n.art} href={entityHref("note", n.slug)}>{n.name}</Chip>)}
              </div>
            </section>
          )}

          {e.houses.length > 0 && <Names title={kind === "perfumer" ? "Worked for" : "Houses"} kind="house" list={e.houses} />}
          {e.perfumers.length > 0 && <Names title={kind === "perfumer" ? "Worked with" : "Perfumers"} kind="perfumer" list={e.perfumers} />}
        </div>
      </main>

      <section className="band">
        <div className="wrap">
          <Suspense fallback={<GridSkeleton total={e.total} />}>
            <Perfumes entity={e} searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </>
  );
}

/** The header picture: a note's painting, or the three most rated bottles standing together. */
function Showcase({ entity: e }: { entity: Entity }) {
  if (e.art) return <Image src={e.art} alt="" width={512} height={512} className={styles.art} priority />;
  if (!e.showcase.length) return <span className={styles.initial} aria-hidden>{e.name.charAt(0)}</span>;
  return (
    <div className={styles.bottles} data-count={e.showcase.length}>
      {e.showcase.map((p, i) => (
        <Link key={p.slug} href={`/perfume/${p.slug}`} className={styles.bottle} style={{ ["--i" as string]: i }} aria-label={`${p.name} by ${p.house.name}`}>
          <BottleImage src={p.image} initial={p.house.name.charAt(0)} alt="" width={480} height={600} priority={i === 0} sizes="(max-width: 800px) 40vw, 20vw" />
        </Link>
      ))}
    </div>
  );
}

/** Where a note sits in the pyramid, as a share of the perfumes that list tiers. */
function Tiers({ tiers }: { tiers: NonNullable<Entity["tiers"]> }) {
  const rows = ([["Top", tiers.top], ["Heart", tiers.heart], ["Base", tiers.base]] as const);
  const sum = rows.reduce((s, [, n]) => s + n, 0);
  if (!sum) return null;
  return (
    <section className={styles.section}>
      <h2 className={styles.h}>Where it sits</h2>
      <div className={styles.tiers}>
        {rows.map(([label, n]) => (
          <div key={label}>
            <span className="label mute">{label}</span>
            <span className={styles.tierShare}>{Math.round((n / sum) * 100)}%</span>
            <span className={styles.tierBar}><i style={{ ["--w" as string]: `${(n / sum) * 100}%` }} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Names({ title, kind, list }: { title: string; kind: EntityKind; list: Entity["houses"] }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.h}>{title}</h2>
      <ul className={styles.names}>
        {list.map((x) => (
          <li key={x.slug}><Link href={entityHref(kind, x.slug)}>{x.name}</Link> <span className="small mute">{x.count}</span></li>
        ))}
      </ul>
    </section>
  );
}

async function Perfumes({ entity: e, searchParams }: { entity: Entity; searchParams: Props["searchParams"] }) {
  const { sort = "popular", page = 1 } = parseSearch(await searchParams);
  const result = await getEntityPerfumes(e.kind, e.slug, sort, page);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (s: Sort, p = 1) => {
    const q = new URLSearchParams();
    if (s !== "popular") q.set("sort", s);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return `${entityHref(e.kind, e.slug)}${qs ? `?${qs}` : ""}`;
  };
  return (
    <>
      <div className={styles.gridHead}>
        <h2>All {result.total.toLocaleString("en")} <em>{result.total === 1 ? "perfume" : "perfumes"}</em></h2>
        <nav className={styles.sorts} aria-label="Sort">
          {SORTS.map(([s, label]) => (
            <Link key={s} href={href(s)} aria-current={s === sort ? "true" : undefined} scroll={false}>{label}</Link>
          ))}
        </nav>
      </div>
      {result.items.length ? <PerfumeGrid perfumes={result.items} /> : <p className="mute">No perfumes on this page.</p>}
      {pages > 1 && (
        <nav className={styles.pages} aria-label="Pages">
          {result.page > 1 ? <Button variant="ghost" size="sm" href={href(sort, result.page - 1)}>Previous</Button> : <span />}
          <span className="small mute">Page {result.page} of {pages}</span>
          {result.page < pages ? <Button variant="ghost" size="sm" href={href(sort, result.page + 1)}>Next</Button> : <span />}
        </nav>
      )}
    </>
  );
}

function GridSkeleton({ total }: { total: number }) {
  return (
    <>
      <div className={styles.gridHead}><h2>All {total.toLocaleString("en")} <em>{total === 1 ? "perfume" : "perfumes"}</em></h2></div>
      <PerfumeGridSkeleton count={Math.min(8, total)} />
    </>
  );
}

function HeadSkeleton({ kind }: { kind: EntityKind }) {
  const line = (width: string, height = 14) => <i className={`${styles.ghostLine} pulse`} style={{ width, height }} />;
  return (
    <main className={styles.page} role="status" aria-label={`Loading ${KIND_LABEL[kind].toLowerCase()}`}>
      <div className={`${styles.field} ${styles.ghostField} pulse`} />
      <div className={styles.info}>
        {line("30%", 12)}
        {line("70%", 56)}
        {line("90%", 18)}
        {[90, 75, 60, 45, 30].map((w) => <div key={w}>{line(`${w}%`, 6)}</div>)}
      </div>
    </main>
  );
}
