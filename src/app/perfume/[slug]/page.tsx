import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { accordLabel } from "@/design/tokens";
import { AccordBars, Chip, FadeImage, ScentField } from "@/components/ui";
import { PerfumeGrid, PerfumeGridSkeleton } from "@/components/catalog";
import { getHome, getPerfume, getRelated, searchHref, type NoteRef, type Perfume } from "@/lib/catalog";
import styles from "./perfume.module.css";

export async function generateStaticParams() {
  const { featured } = await getHome();
  return featured.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/perfume/[slug]">): Promise<Metadata> {
  const p = await getPerfume((await params).slug);
  if (!p) return { title: "Not found" };
  const line = [p.house.name, p.concentration, p.year].filter(Boolean).join(" · ");
  return { title: `${p.name} by ${p.house.name}`, description: `${p.name}, ${line}. ${p.accords.slice(0, 3).map((a) => accordLabel(a.key)).join(", ")}.` };
}

export default function PerfumePage(props: PageProps<"/perfume/[slug]">) {
  return (
    <Suspense fallback={<PerfumeSkeleton />}>
      <PerfumeDetails params={props.params} />
    </Suspense>
  );
}

const GENDER = { women: "For women", men: "For men", unisex: "Shared" } as const;
const score = (n: number | null) => (n === null ? "–" : n.toFixed(1));

async function PerfumeDetails({ params }: Pick<PageProps<"/perfume/[slug]">, "params">) {
  const p = await getPerfume((await params).slug);
  if (!p) notFound();
  const field = { accords: p.accords, seed: p.slug };
  return (
    <>
      <main className={styles.page}>
        <ViewTransition name={`field-${p.slug}`} share="morph" default="none">
          <ScentField {...field} drift className={styles.field}>
            {p.image && <FadeImage className={styles.bottle} src={p.image} alt={`${p.name} by ${p.house.name}`} width={720} height={900} priority sizes="(max-width: 800px) 90vw, 45vw" />}
          </ScentField>
        </ViewTransition>

        <div className={`${styles.info} reveal`}>
          <p className="label mute">
            <Link href={searchHref({ house: p.house.slug })}>{p.house.name}</Link>
            {[p.concentration, p.year].filter(Boolean).map((x) => ` · ${x}`)}
          </p>
          <h1>{p.name}</h1>
          {p.tagline && <p className="lead">{p.tagline}</p>}
          {p.gender && <p className="small mute">{GENDER[p.gender]}</p>}

          {p.accords.length > 0 && (
            <section className={styles.section}>
              <div className="row" style={{ marginBlock: 0 }}>
                {p.accords.slice(0, 3).map((a) => <Chip key={a.key} accord={a.key} href={searchHref({ accord: a.key })}>{accordLabel(a.key)}</Chip>)}
              </div>
              <AccordBars accords={p.accords} />
            </section>
          )}

          {p.votes > 0 && (
            <section className={styles.stats} aria-label="Ratings">
              <div><span className="big">{score(p.rating)}</span><span className="small mute">Rating · {p.votes.toLocaleString("en")} votes</span></div>
              <div><span className="big">{score(p.longevity)}</span><span className="small mute">Longevity</span></div>
              <div><span className="big">{score(p.sillage)}</span><span className="small mute">Sillage</span></div>
            </section>
          )}

          <Notes notes={p.notes} />

          {p.description && <p>{p.description}</p>}

          {p.perfumers.length > 0 && (
            <p className="small"><span className="mute">Perfumer{p.perfumers.length > 1 ? "s" : ""} </span>{p.perfumers.map((x) => x.name).join(", ")}</p>
          )}
          {p.sourceUrl && <p className="small mute">Notes and scores out of 10 from <a href={p.sourceUrl} rel="noopener" target="_blank">Parfumo</a>.</p>}
        </div>
      </main>
      <Suspense fallback={<section className="band"><div className="wrap"><div className={styles.more}><h2>More from {p.house.name}</h2></div><PerfumeGridSkeleton count={4} /></div></section>}>
        <Related perfume={p} />
      </Suspense>
    </>
  );
}

function Notes({ notes }: { notes: Perfume["notes"] }) {
  const tiers: [string, NoteRef[]][] = [["Top", notes.top], ["Heart", notes.heart], ["Base", notes.base], ["Notes", notes.general]];
  const shown = tiers.filter(([, list]) => list.length > 0);
  if (!shown.length) return null;
  return (
    <section className={styles.section}>
      <h2 className={styles.h}>Notes</h2>
      <dl className={styles.pyramid}>
        {shown.map(([label, list]) => (
          <div key={label}>
            {(shown.length > 1 || label !== "Notes") && <dt className="label mute">{label}</dt>}
            <dd>{list.map((n) => <Chip key={n.slug} accord={n.family ?? undefined} href={searchHref({ q: n.name })}>{n.name}</Chip>)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

async function Related({ perfume }: { perfume: Perfume }) {
  const related = await getRelated(perfume);
  if (!related.length) return null;
  return (
    <section className="band">
      <div className="wrap">
        <div className={styles.more}>
          <h2>More from {perfume.house.name}</h2>
          <Link href={searchHref({ house: perfume.house.slug })} className="small">See all</Link>
        </div>
        <PerfumeGrid perfumes={related} />
      </div>
    </section>
  );
}

function PerfumeSkeleton() {
  const line = (width: string, height = 14) => <i className={`${styles.ghostLine} pulse`} style={{ width, height }} />;
  return (
    <main className={styles.page} role="status" aria-label="Loading perfume">
      <div className={`${styles.field} pulse`} />
      <div className={styles.info}>
        {line("40%", 12)}
        {line("75%", 56)}
        <div className="row" style={{ marginBlock: 0 }}>{[0, 1, 2].map((i) => <i key={i} className={`${styles.ghostChip} pulse`} />)}</div>
        {[90, 75, 60, 45, 30].map((w) => <div key={w}>{line(`${w}%`, 6)}</div>)}
      </div>
    </main>
  );
}
