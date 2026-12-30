import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { accordColor, accordLabel } from "@/design/tokens";
import { AccordBars, BottleImage, Button, Chip, ScentField } from "@/components/ui";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { entityHref, getEntity, getEntityPerfumes, getIndex, parseSearch, type Entity, type EntityKind, type Sort } from "@/lib/catalog";
import { PerfumeGrid, PerfumeGridSkeleton } from "./PerfumeGrid";
import { NoteMap } from "./NoteMap";
import { originOf } from "@/lib/catalog/world";
import styles from "./Entity.module.css";

/*
 * The page of a house, note or perfumer: a portrait drawn from its perfumes (accords, notes, the
 * houses and people around it), then every perfume, paged, with a sort. /house, /note and /perfumer
 * each export `entityPage(kind)`.
 */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const KIND_LABEL: Record<EntityKind, string> = { house: "House", note: "Note", perfumer: "Perfumer" };
const SORTS: [Sort, string][] = [["popular", "Best known"], ["newest", "Newest"], ["name", "A to Z"]];

/** The ones with most perfumes are ready before anyone visits (every house and perfumer, for now); the rest are built and kept on their first visit. */
const PREBUILT = 250;

export function entityPage(kind: EntityKind) {
  async function generateStaticParams() {
    return [...(await getIndex(kind))].sort((a, b) => b.count - a.count).slice(0, PREBUILT).map(({ slug }) => ({ slug }));
  }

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

  return { generateStaticParams, generateMetadata, Page };
}

/** The meta description: the written copy's first sentence, or the plain facts. */
function lead(e: Entity) {
  if (e.description) return e.description.split(/(?<=\.)\s/)[0];
  const n = `${e.total.toLocaleString("en")} ${e.total === 1 ? "perfume" : "perfumes"}`;
  return e.kind === "note" ? `${e.name} in ${n}.` : e.kind === "perfumer" ? `${n} by ${e.name}.` : `${n} from ${e.name}.`;
}

async function Head({ kind, params, searchParams }: { kind: EntityKind } & Props) {
  const e = await getEntity(kind, (await params).slug);
  if (!e) notFound();
  return (
    <>
      {kind === "note" ? <NoteHead entity={e} /> : <ProfileHead entity={e} />}
      <section className="band">
        <div className="wrap">
          <Suspense fallback={<GridSkeleton entity={e} />}>
            <Perfumes entity={e} searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </>
  );
}

const span = (years: Entity["years"]) => (years ? (years[0] === years[1] ? String(years[0]) : `${years[0]}–${years[1]}`) : null);

/** A house or a perfumer: their bottles, a few facts, their story and the people or houses around them. */
function ProfileHead({ entity: e }: { entity: Entity }) {
  const house = e.kind === "house";
  const facts: [string, string | null][] = house
    ? [["Founded", e.founded ? String(e.founded) : null], ["Perfumes", e.total.toLocaleString("en")], ["Country", e.country]]
    : [["Perfumes", e.total.toLocaleString("en")], ["Houses", e.people.length ? String(e.people.length) : null], ["Years", span(e.years)]];
  return (
    <main className={styles.page}>
      <ScentField accords={e.showcase[0]?.accords ?? []} seed={e.slug} drift className={styles.field}>
        <Showcase entity={e} />
      </ScentField>

      <div className={`${styles.info} reveal`}>
        <p className="label mute"><Link href={`/${e.kind}s`}>{KIND_LABEL[e.kind]}s</Link></p>
        <h1>{e.name}</h1>
        <dl className={styles.facts}>
          {facts.filter(([, v]) => v).map(([label, value]) => (
            <div key={label}><dt className="label mute">{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        {e.description && <Prose text={e.description} className={styles.story} />}
        {e.people.length > 0 && <Names title={house ? "Perfumers" : "Worked for"} kind={house ? "perfumer" : "house"} list={e.people} />}
      </div>
    </main>
  );
}

/** A note: its painting on its colour field, what it is, where it sits, what it's paired with, and how it's made. */
function NoteHead({ entity: e }: { entity: Entity }) {
  const origin = e.origin ?? (e.places.length ? null : "No info.");
  const about = ([["Origin", origin], ["How it's made", e.extraction]] as const).filter(([, t]) => t);
  return (
    <>
      <ScentField accords={e.accords} seed={e.slug} drift className={styles.noteHero}>
        <div className={`wrap ${styles.noteInner}`}>
          <div className={`${styles.noteCopy} reveal`}>
            <p className="label"><Link href="/notes">Notes</Link>{e.family && ` · ${accordLabel(e.family)}`}</p>
            <h1 className={styles.noteName}>{e.name}</h1>
            {e.description ? <Prose text={e.description} className={styles.noteLead} /> : <p className={styles.noteLead}>In {e.total.toLocaleString("en")} {e.total === 1 ? "perfume" : "perfumes"}.</p>}
          </div>
          <div className={styles.noteArt}>
            {e.art ? <Image src={e.art} alt="" width={512} height={512} unoptimized priority /> : <span className={styles.initial} aria-hidden>{e.name.charAt(0)}</span>}
          </div>
        </div>
      </ScentField>

      <section className="band">
        <div className={`wrap ${styles.noteFacts}`}>
          {e.tiers && <Tiers tiers={e.tiers} />}
          {e.accords.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.h}>Accords</h2>
              <AccordBars accords={e.accords} />
            </section>
          )}
          {e.pairs.length > 0 && <Pairs entity={e} />}
        </div>
        {(about.length > 0 || e.places.length > 0) && (
          <div className={`wrap ${styles.about}`}>
            <div className={styles.aboutText}>
              {about.map(([title, text]) => (
                <section key={title} className={styles.section}>
                  <h2 className={styles.h}>{title}</h2>
                  <Prose text={text!} />
                </section>
              ))}
            </div>
            {e.places.length > 0 && <NoteMap places={e.places} name={e.name} slug={worldSlug(e)} color={accordColor(e.family ?? e.accords[0]?.key ?? "woody")} />}
          </div>
        )}
      </section>
    </>
  );
}

/** The notes most often listed alongside this one, with the share of its perfumes that list both. */
function Pairs({ entity: e }: { entity: Entity }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.h}>Most paired with</h2>
      <ol className={styles.pairs}>
        {e.pairs.map((n) => {
          const share = Math.round((n.count / e.sample) * 100);
          return (
            <li key={n.slug}>
              <Chip accord={n.family ?? undefined} art={n.art} href={entityHref("note", n.slug)}>{n.name}</Chip>
              <span className={styles.pairBar} aria-hidden><i style={{ ["--w" as string]: `${share}%` }} /></span>
              <span className={styles.pairShare}>{share}%</span>
            </li>
          );
        })}
      </ol>
      <p className="small mute">Share of {e.name.toLowerCase()} perfumes that also list each note.</p>
    </section>
  );
}

/** Copy split into paragraphs on blank lines. */
function Prose({ text, className }: { text: string; className?: string }) {
  return <div className={className}>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>;
}

/** The header picture of a house or perfumer: their three best known bottles standing together. */
function Showcase({ entity: e }: { entity: Entity }) {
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

function Names({ title, kind, list }: { title: string; kind: EntityKind; list: Entity["people"] }) {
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
        <GridTitle entity={e} total={result.total} />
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

function GridTitle({ entity: e, total }: { entity: Entity; total: number }) {
  const n = total.toLocaleString("en");
  return e.kind === "note"
    ? <h2>{n} {total === 1 ? "perfume" : "perfumes"} with <em>{e.name.toLowerCase()}</em></h2>
    : <h2>All {n} <em>{total === 1 ? "perfume" : "perfumes"}</em></h2>;
}

function GridSkeleton({ entity }: { entity: Entity }) {
  return (
    <>
      <div className={styles.gridHead}><GridTitle entity={entity} total={entity.total} /></div>
      <PerfumeGridSkeleton count={Math.min(8, entity.total)} />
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

/** The note the globe shows for this one: itself, or the note a regional one ("calabrian-bergamot") comes from. */
function worldSlug(e: Entity) {
  return originOf(e.slug)?.note;
}
