import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition, type CSSProperties } from "react";
import { mix } from "@/design/field";
import { accordColor, accordLabel } from "@/design/tokens";
import { AccordBars, BottleImage, Button, Chip } from "@/components/ui";
import { OnYourShelf, Special, Wear } from "@/components/perfume";
import { SkeletonField } from "./SkeletonField";
import { DevPerfume } from "@/components/dev";
import { cardOf, type Card } from "@/lib/catalog/cards";
import { entityHref, familyFromName, getNext, getPerfume, listPerfumeSlugs, placeOf, syntheticAbout, type NoteRef, type Perfume } from "@/lib/catalog";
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
  const line = [p.house.name, p.concentration, cardOf(p.slug)?.year ?? p.year].filter(Boolean).join(" · ");
  const description = `${lineOf(p)} ${line}.`;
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

async function PerfumeDetails({ params }: Pick<PageProps<"/perfume/[slug]">, "params">) {
  const p = await getPerfume((await params).slug);
  if (!p) notFound();
  // Only the sample catalogue has perfumes without a card. Their pages show what the catalogue knows.
  const card = cardOf(p.slug);
  const year = card?.year ?? p.year;
  const notes = [...p.notes.top, ...p.notes.heart, ...p.notes.base, ...p.notes.general];
  const special = card?.special && <Special special={card.special} notes={notes} />;
  const at = card?.special?.after ?? "day";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    brand: { "@type": "Brand", name: p.house.name },
    category: ["Perfume", p.concentration].filter(Boolean).join(" > "),
    description: lineOf(p),
    ...(p.image ? { image: new URL(p.image, SITE_URL).toString() } : {}),
    ...(year ? { releaseDate: String(year) } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <CountUsage event="view" subject={p.slug} />
      <main>
        <header className={styles.hero}>
          <ViewTransition name={`field-${p.slug}`} share="morph-field" default="none"><div className={styles.field} style={{ background: heroField(p, card) }} aria-hidden /></ViewTransition>
          <p className="label">
            <Link href={entityHref("house", p.house.slug)}>{p.house.name}</Link>
            {[p.concentration, year].filter(Boolean).map((x) => `, ${x}`)}
          </p>
          <h1 style={nameSize(p.name)}>{p.name}</h1>
          <p className={styles.tagline}>{lineOf(p)}</p>
          <ViewTransition name={`bottle-${p.slug}`} share="morph-bottle" default="none">
            <div className={styles.stand}>
              <BottleImage key={p.image ?? "none"} cardOf={p.slug} unoptimized className={styles.bottle} src={p.image} initial={p.house.name.charAt(0)} alt={`${p.name} by ${p.house.name}`} width={720} height={900} priority />
            </div>
          </ViewTransition>
          <div className={styles.actions}>
            <AddToCollection slug={p.slug} name={p.name} solid />
            {p.accords.length > 0 && <Button href={`/perfume/${p.slug}/similar`} variant="ghost" className={styles.similar} prefetch>Find similar perfumes</Button>}
          </div>
        </header>

        <section className="band">
          <div className={`wrap ${styles.read}`}>
            {card && <div className={`${styles.story} rise`}>{card.story.map((t) => <p key={t}>{t}</p>)}</div>}
            {p.accords.length > 0 && <div className={`${styles.accords} rise`}><h2>What it’s made of</h2><AccordBars accords={p.accords} because={card?.accords ?? {}} /></div>}
          </div>
        </section>

        {at === "story" && special}
        <Day perfume={p} card={card} />
        {at === "day" && special}
        {card && <Wear wear={card.wear} price={card.price} />}
        {at === "wear" && special}
        {card && <People card={card} />}
        <OnYourShelf perfume={{ slug: p.slug, name: p.name, house: p.house, year, concentration: p.concentration, image: p.image, accords: p.accords, votes: p.votes }} />
        <Suspense fallback={null}><Next perfume={p} /></Suspense>
        {card && <Sources card={card} perfume={p} />}
      </main>
      <Suspense fallback={null}><DevPerfume perfume={p} /></Suspense>
    </>
  );
}

const lineOf = (p: Perfume) => cardOf(p.slug)?.tagline ?? p.tagline ?? summary(p);

/** Light at the top, in both themes, so the name always stands on it. */
const LIGHT = "#f3f2ee";
function heroField(p: Perfume, card: Card | null) {
  const own = p.accords.slice(0, 3).map((a) => accordColor(a.key));
  const [a, b, c, d] = card?.hero ?? [mix(own[0] ?? LIGHT, LIGHT, 0.6), own[0] ?? LIGHT, own[1] ?? own[0] ?? LIGHT, own[2] ?? own[0] ?? LIGHT];
  return `linear-gradient(180deg, ${LIGHT} 0%, ${a} 15%, ${b} 40%, ${c} 70%, ${d} 100%)`;
}

/** How wide a letter may be, in vw, so a short name fills the screen and a long one still fits. */
const nameSize = ({ length }: string) => ({ "--size": Math.max(11, Math.min(18, 22 - length)), "--phone": Math.max(14, Math.min(28, 200 / length)) }) as CSSProperties;

/** Top, heart and base in the order you meet them: what each is like, over the notes in it. */
function Day({ perfume: { notes }, card }: { perfume: Perfume; card: Card | null }) {
  const all: [string, NoteRef[]][] = [["Top", notes.top], ["Heart", notes.heart], ["Base", notes.base]];
  const colors = card?.day.colors;
  const chips = (list: NoteRef[]) => <div className={styles.chips}>{list.map((n) => <Chip key={n.slug} accord={n.family ?? familyFromName(n.name) ?? undefined} art={n.art} href={entityHref("note", n.slug)} detail={exactly(n)}>{n.name}</Chip>)}</div>;
  const shown = all.map(([label, list], i) => ({ label, list, step: card?.day.steps[i], i })).filter((t) => t.step || t.list.length);
  if (!shown.length && !notes.general.length) return null;
  return (
    <section className="band">
      <div className="wrap rise">
        <h2 className={styles.dayTitle}>{card?.day.title ?? "Notes"}</h2>
        {shown.length > 0 && (
          <div className={styles.day}>
            {shown.map(({ label, list, step, i }) => (
              <div key={label}>
                {step && colors ? (
                  <div className={styles.step} style={{ background: `linear-gradient(90deg, ${colors[i]}, ${colors[i + 1]})` }}>
                    <h3><b>{label}</b> {step.when.charAt(0).toLowerCase() + step.when.slice(1)}</h3>
                    <p>{step.line}</p>
                  </div>
                ) : <h3 className="label mute">{label}</h3>}
                {chips(list)}
              </div>
            ))}
          </div>
        )}
        {notes.general.length > 0 && <div className={styles.general}>{chips(notes.general)}</div>}
        {card?.day.note && <p className={`${styles.dayNote} small mute`}>{card.day.note}</p>}
      </div>
    </section>
  );
}

/** What the people we read like, what puts them off, and where they disagree, unless the page's own section already shows that. */
function People({ card: { people, critics, special } }: { card: Card }) {
  const split = special?.type === "voices" || special?.type === "sides";
  const columns: [string, string][] = [
    ["What people like", people.like],
    ["What puts people off", people.putOff ?? "We found no complaints."],
    ...(people.disagree && !split ? [["Where they disagree", people.disagree] as [string, string]] : []),
  ];
  return (
    <section className="band" aria-label="What people say">
      <div className={`wrap ${styles.people} rise`}>
        {columns.map(([title, text]) => <div key={title}><h3>{title}</h3><p>{text.replace(/[^.?!]$/, "$&.")}</p></div>)}
      </div>
      {!critics && <p className={`wrap ${styles.noCritic} small mute`}>We found no critic who has reviewed it, so this comes from people who own it.</p>}
    </section>
  );
}

async function Next({ perfume }: { perfume: Perfume }) {
  const next = await getNext(perfume.slug);
  if (!next.length) return null;
  return (
    <section className="band">
      <div className="wrap">
        <div className={`${styles.more} rise`}>
          <h2>If you like {perfume.name}</h2>
          <Link href={entityHref("house", perfume.house.slug)} className="small">More from {perfume.house.name}</Link>
        </div>
        <ul className={styles.next}>
          {next.map(({ perfume: n, line, alike }, i) => (
            <li key={n.slug} className="rise" style={{ ["--i" as string]: i }}>
              <Link href={`/perfume/${n.slug}`} prefetch>
                <span className={styles.nextBottle}><BottleImage src={n.image} initial={n.house.name.charAt(0)} alt="" width={360} height={450} sizes="240px" /></span>
                <span className={styles.nextName}>{n.name} <span className="mute">{n.house.name}</span></span>
                <span className="mute">{alike}% alike. {line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Sources({ card, perfume: p }: { card: Card; perfume: Perfume }) {
  const makers = card.perfumerInDoubt ? [] : p.perfumers;
  return (
    <section className={`band ${styles.sources}`}>
      <p className="wrap small mute">
        {makers.length > 0 && <>Made by {makers.map((x, i) => <span key={x.slug}>{i > 0 && (i === makers.length - 1 ? " and " : ", ")}<Link href={entityHref("perfumer", x.slug)}>{x.name}</Link></span>)}. </>}
        We haven’t smelled this one. We read the house’s notes and these {card.critics ? "reviews" : "owners’ reviews"}:{" "}
        {card.sources.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} rel="noopener">{s.name}</a></span>)}.
      </p>
    </section>
  );
}

/** A one-line portrait from the accords, used when it has no tagline. */
function summary(p: Perfume) {
  const [a, b, c] = p.accords.map((x) => accordLabel(x.key).toLowerCase());
  if (!a) return "";
  const article = /^[aeiou]/.test(a) ? "An" : "A";
  return `${article} ${a} perfume${b ? ` with ${c ? `${b} and ${c}` : b} facets` : ""}.`;
}

/** What hovering a note adds: the exact ingredient its source names, and where that comes from or, for a synthetic, what it is. */
function exactly({ variants }: NoteRef) {
  if (!variants?.length) return undefined;
  return variants.map((v) => {
    const place = placeOf(v.slug), about = syntheticAbout(v.slug);
    return <span key={v.slug}><b>{v.name}</b>{place && <> from {place}</>}{about && <>, {about}</>}</span>;
  });
}

function PerfumeSkeleton() {
  return <main role="status" aria-label="Loading perfume"><Suspense fallback={<SkeletonField plain />}><SkeletonField /></Suspense></main>;
}
