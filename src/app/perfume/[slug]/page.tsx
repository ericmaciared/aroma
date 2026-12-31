import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { accordLabel } from "@/design/tokens";
import { AccordBars, BottleImage, Button, Chip, ScentField } from "@/components/ui";
import { GhostField, SkeletonField } from "./SkeletonField";
import { PerfumeGrid, PerfumeGridSkeleton } from "@/components/catalog";
import { DevPerfume } from "@/components/dev";
import { estimates, PRICE_LEVELS, type Estimates } from "@/lib/catalog/estimates";
import { entityHref, getPerfume, getRelated, listPerfumeSlugs, placeOf, searchHref, syntheticAbout, type NoteRef, type Perfume } from "@/lib/catalog";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { AddToCollection } from "@/components/shelf";
import { CountUsage } from "@/components/site";
import { SITE_URL } from "@/lib/site";
import styles from "./perfume.module.css";

/** The best known perfumes are ready before anyone visits; the rest are built and kept on their first visit. */
const PREBUILT = 500;

export async function generateStaticParams() {
  return (await listPerfumeSlugs()).slice(0, PREBUILT).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/perfume/[slug]">): Promise<Metadata> {
  const p = await getPerfume((await params).slug);
  if (!p) return { title: "Not found" };
  const line = [p.house.name, p.concentration, p.year].filter(Boolean).join(" · ");
  const description = `${p.tagline ?? summary(p)} ${line}.`;
  return {
    title: `${p.name} by ${p.house.name}`,
    description,
    alternates: { canonical: `/perfume/${p.slug}` },
    openGraph: { title: `${p.name} by ${p.house.name}`, description, url: `/perfume/${p.slug}`, type: "article" },
  };
}

export default function PerfumePage(props: PageProps<"/perfume/[slug]">) {
  return (
    <PageTransition>
      <Suspense fallback={<SkeletonOut><PerfumeSkeleton /></SkeletonOut>}>
        <ContentIn><div><PerfumeDetails params={props.params} /></div></ContentIn>
      </Suspense>
    </PageTransition>
  );
}

const GENDER = { women: "Made for women", men: "Made for men", unisex: "Made to share" } as const;

async function PerfumeDetails({ params }: Pick<PageProps<"/perfume/[slug]">, "params">) {
  const p = await getPerfume((await params).slug);
  if (!p) notFound();
  const field = { accords: p.accords, seed: p.slug };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    brand: { "@type": "Brand", name: p.house.name },
    category: ["Perfume", p.concentration].filter(Boolean).join(" > "),
    description: p.tagline ?? summary(p),
    ...(p.image ? { image: new URL(p.image, SITE_URL).toString() } : {}),
    ...(p.year ? { releaseDate: String(p.year) } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <CountUsage event="view" subject={p.slug} />
      <main className={styles.page}>
        <ViewTransition name={`field-${p.slug}`} share="morph" default="none">
          <ScentField {...field} drift className={styles.field}>
            <BottleImage key={p.image ?? "none"} cardOf={p.slug} unoptimized className={styles.bottle} src={p.image} initial={p.house.name.charAt(0)} alt={`${p.name} by ${p.house.name}`} width={720} height={900} priority />
          </ScentField>
        </ViewTransition>

        <div className={`${styles.info} reveal`}>
          <p className="label mute">
            <Link href={entityHref("house", p.house.slug)}>{p.house.name}</Link>
            {[p.concentration, p.year].filter(Boolean).map((x) => ` · ${x}`)}
          </p>
          <h1>{p.name}</h1>
          <p className={styles.tagline}>{p.tagline ?? summary(p)}</p>
          {p.gender && <p className="small mute">{GENDER[p.gender]}</p>}
          {p.accords.length > 0 && <p className={styles.similar}><Button href={`/perfume/${p.slug}/similar`} prefetch>Find similar perfumes</Button></p>}

          {p.accords.length > 0 && (
            <section className={styles.section}>
              <div className="row" style={{ marginBlock: 0 }}>
                {p.accords.slice(0, 3).map((a) => <Chip key={a.key} accord={a.key} href={searchHref({ accord: a.key })}>{accordLabel(a.key)}</Chip>)}
              </div>
              <AccordBars accords={p.accords} />
            </section>
          )}

          {(p.longevity !== null || p.sillage !== null) && (
            <section className={styles.profile} aria-label="How it wears">
              <Meter label="Longevity" value={p.longevity} words={LONGEVITY} />
              <Meter label="Sillage" value={p.sillage} words={SILLAGE} />
            </section>
          )}

          <Notes notes={p.notes} estimated={p.notesEstimated} />

          <Estimated {...estimates(p)} />

          {p.description && <p>{p.description}</p>}

          {p.perfumers.length > 0 && (
            <p className="small"><span className="mute">Perfumer{p.perfumers.length > 1 ? "s" : ""} </span>{p.perfumers.map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link href={entityHref("perfumer", x.slug)}>{x.name}</Link></span>)}</p>
          )}

          <Credit url={p.sourceUrl} />

          <AddToCollection slug={p.slug} name={p.name} />
        </div>
      </main>
      <Suspense fallback={null}><DevPerfume perfume={p} /></Suspense>
      <Suspense fallback={<section className="band"><div className="wrap"><div className={`${styles.more} rise`}><h2>More from {p.house.name}</h2></div><PerfumeGridSkeleton count={4} /></div></section>}>
        <Related perfume={p} />
      </Suspense>
    </>
  );
}

/** Words for a 0 to 10 score, from the lowest band up. */
const LONGEVITY = ["Fleeting", "Short", "Moderate", "Long-lasting", "Very long-lasting"];
const SILLAGE = ["Close to the skin", "Soft", "Moderate", "Strong", "Fills the room"];
const band = (v: number, words: string[]) => words[Math.min(words.length - 1, Math.max(0, Math.floor((v - 3) / 1.4)))];

function Meter({ label, value, words }: { label: string; value: number | null; words: string[] }) {
  if (value === null) return null;
  return (
    <div className={styles.meter}>
      <span className="label mute">{label}</span>
      <span className={styles.meterWord}>{band(value, words)}</span>
      <span className={styles.meterBar} role="meter" aria-valuemin={0} aria-valuemax={10} aria-valuenow={value} aria-label={`${label} ${value} out of 10`}>
        {Array.from({ length: 10 }, (_, i) => <i key={i} data-on={i < Math.round(value) || undefined} />)}
      </span>
    </div>
  );
}

/** Season, occasion, popularity and price, worked out by our own rules. Each is left out when we don't know enough. */
function Estimated({ season, occasion, popularity, price }: Estimates) {
  if (!season && !occasion && !popularity && !price) return null;
  const upTo = (level: number, of: number) => Array.from({ length: of }, (_, i) => i < level);
  return (
    <section className={styles.estimates} aria-label="Our estimates">
      {season && <Steps label="Season" word={season.word} on={season.on} />}
      {occasion && <Steps label="Occasion" word={occasion.word} on={occasion.on} />}
      {popularity && <Steps label="Popularity" word={popularity.word} on={upTo(popularity.level, 5)} />}
      {price && <Steps label="Price" word={price.word} on={upTo(price.level, PRICE_LEVELS)} />}
      <p className="small mute">Our estimates{price && ". Price is for 100 ml, new"}.</p>
    </section>
  );
}

function Steps({ label, word, on }: { label: string; word: string; on: boolean[] }) {
  return (
    <div className={styles.meter}>
      <span className="label mute">{label}</span>
      <span className={styles.meterWord}>{word}</span>
      <span className={styles.meterBar} style={{ gridTemplateColumns: `repeat(${on.length}, 1fr)` }} aria-hidden="true">
        {on.map((lit, i) => <i key={i} data-on={lit || undefined} />)}
      </span>
    </div>
  );
}

/** A one-line portrait from the accords, used until a perfume has its own tagline. */
function summary(p: Perfume) {
  const [a, b, c] = p.accords.map((x) => accordLabel(x.key).toLowerCase());
  if (!a) return "";
  const article = /^[aeiou]/.test(a) ? "An" : "A";
  return `${article} ${a} perfume${b ? ` with ${c ? `${b} and ${c}` : b} facets` : ""}.`;
}

/** Reference sites that let us use their facts if we name them and link to the page. */
const CREDITED: Record<string, string> = { "osmetheca.be": "Osmetheca" };

function Credit({ url }: { url: string | null }) {
  const name = url && CREDITED[new URL(url).host];
  if (!name) return null;
  return <p className="small mute">Some details from <a href={url} rel="noopener" target="_blank">{name}</a></p>;
}

/** What hovering a note adds: the exact ingredient its source names, and where that comes from or, for a synthetic, what it is. */
function exactly({ variants }: NoteRef) {
  if (!variants?.length) return undefined;
  return variants.map((v) => {
    const place = placeOf(v.slug), about = syntheticAbout(v.slug);
    return <span key={v.slug}><b>{v.name}</b>{place && <> from {place}</>}{about && <>, {about}</>}</span>;
  });
}

function Notes({ notes, estimated }: { notes: Perfume["notes"]; estimated: boolean }) {
  const tiers: [string, NoteRef[]][] = [["Top", notes.top], ["Heart", notes.heart], ["Base", notes.base], ["Notes", notes.general]];
  const shown = tiers.filter(([, list]) => list.length > 0);
  if (!shown.length) return null;
  return (
    <section className={`${styles.section} rise`}>
      <h2 className={styles.h}>Notes</h2>
      <dl className={styles.pyramid}>
        {shown.map(([label, list]) => (
          <div key={label}>
            {(shown.length > 1 || label !== "Notes") && <dt className="label mute">{label}</dt>}
            <dd>{list.map((n) => <Chip key={n.slug} accord={n.family ?? undefined} art={n.art} href={entityHref("note", n.slug)} detail={exactly(n)}>{n.name}</Chip>)}</dd>
          </div>
        ))}
      </dl>
      {estimated && <p className="small mute">We found no published pyramid, so each note is where it usually sits.</p>}
    </section>
  );
}

async function Related({ perfume }: { perfume: Perfume }) {
  const related = await getRelated(perfume);
  if (!related.length) return null;
  return (
    <section className="band">
      <div className="wrap">
        <div className={`${styles.more} rise`}>
          <h2>More from {perfume.house.name}</h2>
          <Link href={entityHref("house", perfume.house.slug)} className="small">See all</Link>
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
      <Suspense fallback={<GhostField />}><SkeletonField /></Suspense>
      <div className={styles.info}>
        {line("40%", 12)}
        {line("75%", 56)}
        <div className="row" style={{ marginBlock: 0 }}>{[0, 1, 2].map((i) => <i key={i} className={`${styles.ghostChip} pulse`} />)}</div>
        {[90, 75, 60, 45, 30].map((w) => <div key={w}>{line(`${w}%`, 6)}</div>)}
      </div>
    </main>
  );
}
