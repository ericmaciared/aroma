import Form from "next/form";
import Link from "next/link";
import { accordColor, accordLabel } from "@/design/tokens";
import { fieldAccent, mix, scentField } from "@/design/field";
import { BottleImage, SearchField } from "@/components/ui";
import { PerfumeGrid } from "@/components/catalog";
import { HeroStage, type HeroSlide } from "@/components/home";
import { entityHref, getHome, searchHref, searchPerfumes } from "@/lib/catalog";
import { PageTransition, Words } from "@/components/motion";
import { ACCORD_COPY } from "@/lib/catalog/accord-copy";
import styles from "./home.module.css";

export default async function Home() {
  const { featured, houses, accords, total } = await getHome();
  // The hero leads with the best-rated perfumes, so it doesn't repeat the grid's lead card.
  const byRating = featured.filter((p) => p.image && p.slug !== featured[0]?.slug).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const slides: HeroSlide[] = byRating.slice(0, 5).map((p) => {
    const field = { accords: p.accords, seed: p.slug };
    return { slug: p.slug, name: p.name, house: p.house.name, year: p.year, image: p.image!, field: scentField(field), accent: fieldAccent(field) };
  });
  const lead = [...accords].sort((a, b) => b.count - a.count)[0];

  return (
    <PageTransition>
    <main>
      {slides.length > 0 && (
        <HeroStage slides={slides}>
          <p className="label">A perfume atlas</p>
          <Words as="h1" className="hero-type" text="Every perfume," emphasis="in one open room." />
          <p className={styles.heroLead}>
            {total.toLocaleString("en")} perfumes from {houses.length} {houses.length === 1 ? "house" : "houses"}, each with its notes, accords and how long it lasts.
          </p>
          <Form action="/search" role="search" className={styles.search}>
            <SearchField />
          </Form>
        </HeroStage>
      )}

      <section className="band">
        <div className="wrap">
          <header className={`${styles.head} rise`}>
            <div>
              <p className="label mute">The most rated</p>
              <h2>Most <em>loved</em></h2>
            </div>
            <Link href="/search" className={styles.more}>See all {total.toLocaleString("en")}</Link>
          </header>
          <PerfumeGrid perfumes={featured} priority={1} editorial />
        </div>
      </section>

      {lead && <Spotlight accord={lead.key} count={lead.count} />}

      <section className="band">
        <div className="wrap">
          <header className={`${styles.head} rise`}>
            <div>
              <p className="label mute">Fourteen families</p>
              <h2>Browse by <em>accord</em></h2>
            </div>
            <Link href="/map" className={styles.more}>Explore the scent map</Link>
          </header>
          <div className={styles.tiles}>
            {accords.map(({ key, count }, i) => (
              <Link key={key} href={searchHref({ accord: key })} className={`${styles.tile} rise`} style={{ background: accordColor(key), ["--i" as string]: i % 6 }}>
                <span className={styles.tileName}>{accordLabel(key)}</span>
                <span className={styles.tileMeta}>
                  <span>{ACCORD_COPY[key].notes}</span>
                  <span className="label">{count}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <header className={`${styles.head} rise`}>
            <div>
              <p className="label mute">Who makes them</p>
              <h2>The <em>houses</em></h2>
            </div>
            <Link href="/notes" className={styles.more}>Browse every note</Link>
          </header>
          <ul className={styles.houses}>
            {houses.map((h) => (
              <li key={h.slug} className="rise">
                <Link href={entityHref("house", h.slug)}><span>{h.name}</span><span className="label mute">{h.count}</span></Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
    </PageTransition>
  );
}

/** A full-width band on one accord: an editorial line, its typical notes and a few bottles. */
async function Spotlight({ accord, count }: { accord: Parameters<typeof accordLabel>[0]; count: number }) {
  const { items } = await searchPerfumes({ accord });
  const bottles = items.filter((p) => p.image).slice(0, 4);
  const color = accordColor(accord);
  return (
    <section className={styles.spotlight} style={{ background: `radial-gradient(circle at 80% 20%, ${mix(color, "#ffffff", 0.35)} 0, transparent 55%), linear-gradient(160deg, ${mix(color, "#ffffff", 0.2)}, ${color} 55%, ${mix(color, "#1d1c1a", 0.12)})` }}>
      <div className={`wrap ${styles.spotInner}`}>
        <div className={`${styles.spotCopy} rise`}>
          <p className="label">Accord in focus · {accordLabel(accord)}</p>
          <p className={styles.quote}>{ACCORD_COPY[accord].line}</p>
          <p>{ACCORD_COPY[accord].notes}.</p>
          <Link href={searchHref({ accord })} className={styles.spotLink}>All {count} {accordLabel(accord).toLowerCase()} perfumes</Link>
        </div>
        <div className={styles.spotBottles}>
          {bottles.map((p, i) => (
            <Link key={p.slug} href={`/perfume/${p.slug}`} prefetch className={`${styles.spotBottle} rise`} style={{ ["--i" as string]: i + 1 }} aria-label={`${p.name} by ${p.house.name}`}>
              <span className={styles.spotArt}><BottleImage src={p.image} initial={p.house.name.charAt(0)} alt="" width={360} height={450} sizes="(max-width: 800px) 40vw, 16vw" /></span>
              <span className="small">{p.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
