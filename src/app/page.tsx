import Form from "next/form";
import Link from "next/link";
import { accordLabel } from "@/design/tokens";
import { Chip, SearchField } from "@/components/ui";
import { PerfumeGrid } from "@/components/catalog";
import { getHome, searchHref } from "@/lib/catalog";
import styles from "./home.module.css";

export default async function Home() {
  const { featured, houses, accords, total } = await getHome();
  return (
    <main>
      <section className="band">
        <div className={`wrap ${styles.hero}`}>
          <h1>Every perfume, in one open room.</h1>
          <p className="lead">{total.toLocaleString("en")} perfumes so far, each with its notes, accords and how long it lasts.</p>
          <Form action="/search" role="search" className={styles.search}>
            <SearchField />
          </Form>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className={styles.head}>
            <h2>Most loved</h2>
            <Link href="/search" className="small">See all</Link>
          </div>
          <PerfumeGrid perfumes={featured} priority={4} />
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2 className={styles.h}>Browse by accord</h2>
          <div className={styles.chips}>
            {accords.map((k) => <Chip key={k} accord={k} href={searchHref({ accord: k })}>{accordLabel(k)}</Chip>)}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2 className={styles.h}>Houses</h2>
          <div className={styles.chips}>
            {houses.map((h) => (
              <Chip key={h.slug} href={searchHref({ house: h.slug })}>{h.name} <span className="mute">{h.count}</span></Chip>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
